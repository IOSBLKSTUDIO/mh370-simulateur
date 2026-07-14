// Atmosphère standard (ISA) — conversion Mach → vitesse vraie (TAS).

/** Température ISA (K) à l'altitude-pression (ft). */
export function isaTempK(altFt: number): number {
  if (altFt <= 36089) return 288.15 - 1.98066 * (altFt / 1000)
  return 216.65
}

/** Vitesse du son (kt) à l'altitude (ft). */
export function soundSpeedKt(altFt: number): number {
  return 38.967854 * Math.sqrt(isaTempK(altFt))
}

/** Mach → TAS (kt) à l'altitude (ft), ISA. */
export function machToTAS(mach: number, altFt: number): number {
  return mach * soundSpeedKt(altFt)
}

/** TAS (kt) → Mach à l'altitude (ft), ISA. */
export function tasToMach(tasKt: number, altFt: number): number {
  return tasKt / soundSpeedKt(altFt)
}
