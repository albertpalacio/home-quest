export function inferClimateZone(zip: string) {
  const prefix = Number.parseInt(zip.slice(0, 2), 10);

  if (prefix >= 32 && prefix <= 34) {
    return 'hot_humid';
  }

  if ((prefix >= 85 && prefix <= 89) || (prefix >= 96 && prefix <= 97)) {
    return 'hot_dry';
  }

  if ((prefix >= 4 && prefix <= 26) || (prefix >= 60 && prefix <= 79)) {
    return 'cold';
  }

  if ((prefix >= 90 && prefix <= 95) || prefix === 0) {
    return 'marine';
  }

  return 'mixed_humid';
}
