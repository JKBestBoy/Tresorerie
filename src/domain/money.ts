import type { Cents } from './types'

const eur = new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' })
const eurRound = new Intl.NumberFormat('fr-FR', {
  style: 'currency',
  currency: 'EUR',
  maximumFractionDigits: 0,
})

export function formatEuros(cents: Cents, opts: { round?: boolean } = {}): string {
  return (opts.round ? eurRound : eur).format(cents / 100)
}

/** Convertit une saisie utilisateur ("1 200,50", "1200.5", "1200 €") en centimes. null si invalide. */
export function parseEuros(input: string): Cents | null {
  const cleaned = input.replace(/[\s\u00a0\u202f\u20ac]/g, '').replace(',', '.')
  if (cleaned === '' || !/^-?\d+(\.\d{0,2})?$/.test(cleaned)) return null
  return Math.round(parseFloat(cleaned) * 100)
}

export function eurosToCents(euros: number): Cents {
  return Math.round(euros * 100)
}

/**
 * Saisie d'un montant réel pour une ligne du mois. Sans signe : montant dans le sens
 * normal de la ligne. Avec un signe : « + » = de l'argent qui rentre, « − » = qui sort.
 * Renvoie le montant dans le sens du flux (négatif = sens inverse), null si invalide.
 */
export function parseFlowAmount(input: string, isExpense: boolean): Cents | null {
  const t = input.trim().replace(/^[\u2212\u2013]/, '-')
  const sign = t.startsWith('+') ? 1 : t.startsWith('-') ? -1 : 0
  const c = parseEuros(sign ? t.slice(1) : t)
  if (c === null || c < 0) return null
  if (sign === 0) return c
  // « +20 » sur une dépense = 20 € qui rentrent = dépense inversée
  return isExpense ? -sign * c : sign * c
}

/** Texte à afficher dans le champ pour un montant de ligne (inverse de parseFlowAmount). */
export function flowAmountText(lineAmount: Cents, isExpense: boolean): string {
  const txt = (Math.abs(lineAmount) / 100).toLocaleString('fr-FR', { maximumFractionDigits: 2, useGrouping: false })
  if (lineAmount === 0) return '0'
  const reversed = isExpense ? lineAmount > 0 : lineAmount < 0
  return reversed ? (lineAmount > 0 ? '+' : '-') + txt : txt
}
