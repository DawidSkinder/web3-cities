// Market spans the first row. The remaining rows each hold two Crypto cities.
export function nextCityIndex(key: string, index: number, count: number) {
  const last = count - 1;
  switch (key) {
    case 'Home': return 0;
    case 'End': return last;
    case 'ArrowLeft': return index === 0 ? last : index - 1;
    case 'ArrowRight': return index === last ? 0 : index + 1;
    case 'ArrowUp': return index === 0 ? last : Math.max(0, index - 2);
    case 'ArrowDown': return index === 0 ? 1 : index + 2 > last ? 0 : index + 2;
    default: return null;
  }
}
