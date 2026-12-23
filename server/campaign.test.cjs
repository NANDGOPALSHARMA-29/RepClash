const { test } = require('node:test');
const assert = require('node:assert/strict');
const mongo = require('mongoose');
const { once } = require('node:events');
const { randomUUID } = require('node:crypto');
const { seedCampaign } = require('./dist/services/seedCampaign');
const { CampaignChapter, CampaignLevel, CampaignChallenge, Journey } = require('./dist/models/Campaign');
const { WorkoutSession } = require('./dist/models/WorkoutSession');
const { User } = require('./dist/models/User');
const { adapt, estimate, targetFor, completion, verify, start, complete, nextLevelUnlock } = require('./dist/services/campaign');

test('only level bosses gate progress, exactly until the next IST midnight', () => {
  const midnight = Date.parse('2026-12-22T18:30:00Z');
  const clear = new Date(midnight - 1000);
  for (const done of [0,1,2,3,4,6,249,250])
    assert.equal(nextLevelUnlock(done,clear,midnight-1),null);
  assert.equal(+nextLevelUnlock(5,clear,midnight-1),midnight);
  assert.equal(nextLevelUnlock(5,clear,midnight),null);
  assert.equal(+nextLevelUnlock(25,new Date(midnight),midnight),midnight+86400000);
});

test('campaign accepts relaxed elbow turns but rejects incomplete cycles', () => {
  function cycle(top, low, finish) {
    return verify({ cycles: [[[300,top],[500,low],[800,finish]]], duration:1 },1200,1);
  }
  assert.equal(cycle(142,108,142),1);
  const sample = {
    attempt: randomUUID(), duration: 1, effort: 'steady',
    cycles: [[[300,139,8,137],[500,110,9,137],[800,139,8,137]]],
  };
  assert.equal(verify(completion.parse(sample),1200,1),1);
  sample.cycles[0][1][3]=136;
  assert.equal(completion.safeParse(sample).success,false);
  assert.throws(()=>cycle(138,110,139));
  assert.throws(()=>cycle(139,111,139));
  assert.throws(()=>cycle(139,110,138));
});

test('capacity and recovery adjust in small steps', () => {
  assert.equal(estimate([3,4]),0);
  assert.equal(estimate([10,12,500]),9);
  assert.equal(targetFor(20,99,6),7);
  const state = { baseline: 7, successes: 2, struggles: 0 };
  assert.equal(adapt(state,'comfortable',false).baseline,8);
  assert.equal(adapt(adapt(state,'steady',true),'tired',false).baseline,6);
  assert.throws(()=>verify({ cycles: [[[300,170],[500,160],[800,170]]], duration:1 },1200,1));
});

test('authenticated journey, isolation, replay and chapter boundaries', {skip: !process.env.CAMPAIGN_TEST_URI}, async () => {
  let server;
  try {
    process.env.JWT_SECRET = 'isolated-journey-tests-only';
    process.env.MONGODB_URI = process.env.CAMPAIGN_TEST_URI;
    await mongo.connect(process.env.MONGODB_URI, { dbName: 'journey_test_' + randomUUID().replaceAll('-','') });
    const { createApp } = require('./dist/app');
    const { AUTH_COOKIE_NAME, signAuthToken } = require('./dist/utils/jwt');
    await seedCampaign();
    await seedCampaign();
    assert.equal(await CampaignChapter.countDocuments(),10);
    assert.equal(await CampaignLevel.countDocuments(),50);
    const tasks = await CampaignChallenge.find().sort({_id:1}).lean();
    assert.equal(tasks.length,250);
    assert.equal(new Set(tasks.map(t=>t.story)).size,250);
    tasks.forEach((t,i)=> {
      assert.equal(t.level,1+Math.floor(i/5));
      assert.equal(t.boss,i%5===4);
    });
    const [a,b] = await User.insertMany(['Alice','Ben'].map(name=>({ name, email: name+'@example.com', passwordHash:'test' })));
    await WorkoutSession.insertMany([8,9,10].map(reps=>({userId:a._id,reps,duration:15,cameraCounted:true,
      clientSessionId:randomUUID(),startedAt:new Date(Date.now()-15000),completedAt:new Date()})));
    server=createApp().listen(0,'127.0.0.1');
    await once(server,'listening');
    async function api(path,body,user=a,status=200) {
      const res=await fetch('http://127.0.0.1:'+server.address().port+'/api/campaign/'+path,{
        method:body?'POST':'GET', body:body?JSON.stringify(body):undefined,
        headers:{'Content-Type':'application/json', Cookie:user?AUTH_COOKIE_NAME+'='+signAuthToken(user.id):''}
      });
      const json=await res.json();
      assert.equal(res.status,status,JSON.stringify(json).slice(0,300));
      return json;
    }
    await api('map',null,null,401);
    // A pending workout from A must never upload under B's cookie.
    const upload = await fetch('http://127.0.0.1:'+server.address().port+'/api/workouts',{
      method:'POST', headers:{'Content-Type':'application/json', Cookie:AUTH_COOKIE_NAME+'='+signAuthToken(b.id)},
      body:JSON.stringify({ ownerId:a.id, clientSessionId:randomUUID(), reps:10, duration:20,
        startedAt:new Date(Date.now()-20000), completedAt:new Date() }),
    });
    assert.equal(upload.status,409);
    assert.equal(await WorkoutSession.countDocuments({userId:b.id}),0);
    const map=await api('map');
    assert.equal(map.chapters.length,10);
    assert.ok(!map.chapters[0].levels);
    assert.equal(map.progress.done,0);
    assert.equal(map.progress.calibration,false);
    assert.equal((await api('chapters/1/levels')).length,5);
    assert.equal((await api('levels/1/challenges')).length,5);
    await api('levels/2/challenges',null,a,409);
    await api('start',{id:2},a,409);
    await api('claim',{reward:1},a,409);
    assert.equal((await api('progress',null,b)).calibration,true);
    async function proof(id,user=a,count) {
      const {attempt,remaining}=await api('start',{id},user);
      await Journey.updateOne({userId:user.id},{$set:{issued:new Date(Date.now()-60000)}});
      return {attempt, effort:'steady', duration:30, cycles:Array.from({length:count??remaining},(_,i)=>
        [[400+i*1000,165,8,170],[650+i*1000,90,9,171],[950+i*1000,165,7,170]])};
    }
    const calibration=await proof(0,b,2);
    assert.equal((await api('complete',calibration,b)).done,0);
    const part=await proof(1,a,1);
    await api('complete',part,b,409);
    await api('complete',{...part,reps:999},a,400);
    assert.equal((await api('complete',part)).credit,1);
    const first=await proof(1);
    const result=await api('complete',first);
    assert.equal(result.done,1);
    assert.equal((await api('complete',first)).workoutId,result.workoutId);
    // Simulate a crash between progress commit and history projection.
    await WorkoutSession.deleteOne({_id:result.workoutId});
    await Journey.updateOne({userId:a.id}, {
      $set:{'receipt.pendingHistory':true}, $unset:{'receipt.workoutId':1},
    });
    assert.equal((await api('progress')).xp,10);
    const recovered=await WorkoutSession.findOne({userId:a.id,clientSessionId:'journey-'+first.attempt});
    assert.ok(recovered);
    assert.equal((await api('complete',first)).workoutId,recovered.id);
    // Once acknowledged, a manual deletion must survive a replay.
    await WorkoutSession.deleteOne({_id:recovered.id});
    await api('complete',first);
    assert.equal(await WorkoutSession.countDocuments({clientSessionId:'journey-'+first.attempt}),0);
    assert.equal((await api('progress')).xp,10);
    await Journey.updateOne({userId:a.id},{$set:{restUntil:new Date(Date.now()+86400000)}});
    assert.equal((await api('progress')).restUntil,null);
    await api('start',{id:2});
    assert.equal((await api('progress',null,b)).done,0);
    for (const id of [5,25,250]) {
      await Journey.updateOne({userId:a.id},{$set:{done:id-1,restUntil:null}});
      const outcome=await api('complete',await proof(id));
      assert.equal(outcome.done,id);
      assert.equal(outcome.xp,id===250?645:id===25?145:45);
      const state=await api('progress');
      assert.equal(state.level,Math.min(50,id/5+1));
      if(id===25) {
        assert.equal(state.portrait,1);
        assert.deepEqual(state.claimed,[1]);
        assert.equal(state.world,2);
        await api('claim',{reward:1});
        assert.deepEqual((await api('claim',{reward:1})).claimed,[1]);
      }
    }
    assert.equal((await api('next')).challenge,null);
    assert.deepEqual((await api('progress')).unlocked,[1,10,11]);
    assert.equal((await api('progress',null,b)).xp,0);
    await api('claim',{reward:1},b,409);

    // Run the second player's entire journey, advancing only the recovery clock.
    let last = 0;
    for (let id = 1; id <= 250; id++) {
      if (id > 1 && (id-1)%5 === 0) {
        await assert.rejects(start(b.id,id),/midnight IST/);
        await Journey.updateOne({userId:b.id},{$set:{'receipt.completedAt':new Date(Date.now()-86400000)}});
      }
      const { attempt, remaining } = await start(b.id,id);
      assert.ok(remaining <= 20 && remaining > 0);
      if (last) assert.ok(remaining <= last+1);
      last = remaining;
      await Journey.updateOne({userId:b.id},{$set:{issued:new Date(Date.now()-60000)}});
      const cycles=Array.from({length:remaining},(_,i)=>
        [[400+i*1000,165,8,170],[650+i*1000,90,9,171],[950+i*1000,165,7,170]]);
      const outcome=await complete(b.id,{attempt,cycles,duration:30,effort:'comfortable'});
      assert.equal(outcome.done,id);
    }
    const champion=await api('progress',null,b);
    assert.equal(champion.restUntil,null);
    assert.equal(champion.xp,5750);
    assert.equal(champion.unlocked.length,11);
    assert.equal(champion.portrait,10);
    assert.deepEqual(champion.claimed,Array.from({length:10},(_,i)=>i+1));
    const { seedCampaign: reseed } = require('./dist/services/seedCampaign');
    await Journey.updateOne({userId:a.id},{$unset:{portrait:1},$set:{claimed:[]}});
    await api('claim',{reward:0},b);
    await reseed();
    assert.equal((await api('progress')).portrait,10);
    assert.equal((await api('progress',null,b)).portrait,0);
    assert.ok(!(await api('progress')).claimed.includes(11));
    assert.equal(await WorkoutSession.countDocuments({userId:b.id}),251);
    const cleared = await WorkoutSession.find({userId:b.id, clearedLevel:{$gt:0}})
      .sort({campaignQuest:1}).select('clearedLevel').lean();
    assert.deepEqual(cleared.map(w => w.clearedLevel), Array.from({length:50}, (_,i) => i+1));
    assert.equal((await api('progress')).xp,845);
    await api('start',{id:250},b,409);
  } finally {
    server?.close();
    if(mongo.connection.name?.startsWith('journey_test_')) await mongo.connection.dropDatabase();
    await mongo.disconnect();
  }
});
