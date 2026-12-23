export function AvatarFace({ portrait, name }: { portrait?: string; name?: string }) {
  return portrait ? (
    <img className="size-full rounded-full object-contain" src={portrait} alt="Campaign avatar" />
  ) : (
    <>{Array.from(name ?? '')[0]?.toUpperCase()}</>
  );
}
