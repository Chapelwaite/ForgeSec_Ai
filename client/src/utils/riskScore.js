export function riskLabel(score) {
  if (score == null) return 'Unknown';
  if (score <= 20) return 'Low';
  if (score <= 50) return 'Moderate';
  if (score <= 75) return 'High';
  return 'Critical';
}

export function riskColor(score) {
  if (score == null) return '#64748b';
  if (score <= 20) return '#16a34a';
  if (score <= 50) return '#ca8a04';
  if (score <= 75) return '#ea580c';
  return '#dc2626';
}
