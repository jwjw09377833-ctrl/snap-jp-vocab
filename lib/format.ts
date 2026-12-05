export function formatShortDate(timestamp: number | null): string {
  if (!timestamp) return "";
  const date = new Date(timestamp);
  return `${date.getMonth() + 1}/${date.getDate()}`;
}

export function timeAgo(timestamp: number | null): string {
  if (!timestamp) return "아직 공부 전";
  const diff = Date.now() - timestamp;
  const minutes = Math.floor(diff / 60000);
  if (minutes < 1) return "방금 공부했어요";
  if (minutes < 60) return `${minutes}분 전 공부`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}시간 전 공부`;
  const days = Math.floor(hours / 24);
  if (days === 1) return "어제 공부";
  if (days < 7) return `${days}일 전 공부`;
  return `${formatShortDate(timestamp)} 공부`;
}

export function todayDeckName(): string {
  const date = new Date();
  return `사진 단어장 ${date.getMonth() + 1}/${date.getDate()}`;
}

export function shuffle<T>(items: T[]): T[] {
  const copy = [...items];
  for (let index = copy.length - 1; index > 0; index -= 1) {
    const swap = Math.floor(Math.random() * (index + 1));
    [copy[index], copy[swap]] = [copy[swap], copy[index]];
  }
  return copy;
}
