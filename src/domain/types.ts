/** Mois au format "AAAA-MM" (ex : "2026-11"). Comparable directement en tant que chaîne. */
export type MonthKey = string
/** Montant en centimes d'euro (entier). 120000 = 1 200,00 €. */
export type Cents = number

/**
 * Commun à tous les flux : si coché, le flux tombant dans le MOIS DE DÉPART est
 * considéré comme déjà passé (donc déjà inclus dans le capital de départ) et
 * n'est pas recompté. Sans effet sur les autres mois.
 */
interface Settleable {
  settledInStartMonth?: boolean
}

export interface IncomePeriod extends Settleable {
  id: string
  label: string
  monthlyAmount: Cents
  /** null = depuis toujours (actif dès le mois de départ) */
  startMonth: MonthKey | null
  /** null = sans fin */
  endMonth: MonthKey | null
}

export interface OneOffIncome extends Settleable {
  id: string
  label: string
  amount: Cents
  month: MonthKey
}

export interface FixedExpense extends Settleable {
  id: string
  label: string
  /** Montant de chaque paiement (chaque mois, ou tous les N mois selon `everyMonths`) */
  monthlyAmount: Cents
  startMonth: MonthKey | null
  endMonth: MonthKey | null
  /** Fréquence : 1 = tous les mois (défaut), 2 = tous les 2 mois, 3, 6, 12… */
  everyMonths?: number
  /** Pour une fréquence > 1 : un mois où le paiement tombe (sert de repère au rythme) */
  anchorMonth?: MonthKey
}

export interface PlannedExpense extends Settleable {
  id: string
  label: string
  totalAmount: Cents
  /** Mois du premier paiement */
  month: MonthKey
  /** 1 = comptant, N = payé en N fois */
  installments: number
  /** Écart entre deux échéances en mois : 1 = mensuel (défaut), 3 = trimestriel */
  intervalMonths?: number
  /**
   * Mois exact de chaque échéance, quand elles ne suivent pas un rythme régulier.
   * Prioritaire sur month + intervalMonths s'il a autant d'éléments que d'échéances.
   */
  customMonths?: MonthKey[]
  /**
   * Montant exact de chaque échéance, si elles ne sont pas égales.
   * Absent = découpage automatique de totalAmount en parts égales.
   */
  customAmounts?: Cents[]
}

/** Investissement dont la valeur suit un cours (crypto, action, ETF) ou une valeur fixe. */
export interface Investment {
  id: string
  label: string
  /** Où il est détenu (OKX, PEA…), pour l'affichage */
  account?: string
  /** crypto = cours CoinGecko ; security = cours Yahoo Finance ; fixed = valeur saisie à la main */
  kind: 'crypto' | 'security' | 'fixed'
  /** Identifiant du cours : id CoinGecko ("bitcoin") ou code Yahoo ("ESE.PA") ; vide pour "fixed" */
  symbol: string
  /** Quantité détenue (peut être fractionnaire) ; 1 pour une valeur fixe */
  quantity: number
  /** Prix unitaire de secours en centimes (valeur fixe, ou si le cours en direct est indisponible) */
  manualUnitPrice: Cents
}

export interface Plan {
  schemaVersion: 1
  startingCapital: { amount: Cents; date: string } // date ISO "2026-11-03"
  safetyCushion: Cents
  /** Durée de la projection ; 'auto' = jusqu'au mois de la dernière grosse dépense prévue */
  horizonMonths: 12 | 24 | 'auto'
  incomePeriods: IncomePeriod[]
  oneOffIncomes: OneOffIncome[]
  fixedExpenses: FixedExpense[]
  plannedExpenses: PlannedExpense[]
  /** Investissements (absent sur les plans créés avant leur ajout) */
  investments?: Investment[]
  /**
   * Opérations du relevé ajoutées à un investissement : id de l'opération → investissement crédité
   * et quantité ajoutée (négative pour un retrait), pour pouvoir annuler.
   */
  investLinks?: Record<string, { investmentId: string; quantity: number }>
  /**
   * Pointage du mois de départ : identifiants des flux déjà passés sur le compte
   * (donc déjà inclus dans le solde de départ). Ignoré si `month` n'est plus le mois de départ.
   * Remplace les anciennes cases `settledInStartMonth` de chaque élément.
   */
  settled?: { month: MonthKey; ids: string[] }
  /**
   * Pointage, tous mois confondus : clés « AAAA-MM|id » des flux déjà passés sur le compte
   * (donc déjà inclus dans le solde de départ), y compris payés en avance.
   * Prioritaire sur `settled` et sur les anciennes cases.
   */
  paid?: string[]
  /**
   * Montant réel d'un flux pour un mois donné (clé « AAAA-MM|id », montant positif en centimes),
   * quand il diffère du montant prévu (ex : courses moins chères que prévu ce mois-ci).
   */
  actuals?: Record<string, Cents>
  /**
   * Solde réel constaté au début d'un mois (autre que le mois de départ, dont le solde
   * est `startingCapital`). La projection repart de ce montant à partir de ce mois.
   */
  openings?: Record<MonthKey, Cents>
  /**
   * Solde au début du mois de départ, quand il est connu (fixé à la première mise à jour du solde
   * en cours de mois, ou saisi à la main). Sinon, il est reconstitué : solde saisi − ce qui est déjà passé.
   */
  monthStart?: { month: MonthKey; amount: Cents }
  /**
   * Règles apprises pour les relevés importés :
   * - categories : commerçant (clé) → catégorie
   * - links : « m:commerçant » ou « c:catégorie » → ligne du plan (dépense fixe, revenu…)
   */
  txRules?: { categories: Record<string, string>; links: Record<string, string> }
  /** Mois écoulés archivés à chaque mise à jour du solde (du plus ancien au plus récent) */
  history?: HistoryMonth[]
  /** Ancien réglage (part des investissements comptée dans la sécurité) : n'est plus utilisé. */
  investmentsCountedPct?: number
}

/** 'gap' : écart non prévu du mois en cours (solde réel saisi − ce qui était prévu) */
export type FlowKind = 'income' | 'oneOffIncome' | 'fixedExpense' | 'plannedExpense' | 'gap'

/** Une ligne d'un mois archivé */
export interface HistoryLine {
  id: string
  kind: FlowKind
  label: string
  /** Montant prévu (signé) */
  planned: Cents
  /** Montant retenu (signé) : le montant réel saisi, sinon le prévu */
  amount: Cents
  /** Pointé comme passé sur le compte */
  paid: boolean
}

/** Un mois écoulé, tel qu'il était connu au moment de la mise à jour du solde */
export interface HistoryMonth {
  month: MonthKey
  opening: Cents
  incomes: Cents
  outflows: Cents
  /** Solde de fin de mois prévu par l'app */
  closing: Cents
  lines: HistoryLine[]
  /** Solde réel saisi à la mise à jour suivante (sur le dernier mois archivé) */
  realBalance?: { amount: Cents; date: string }
  archivedAt: string
}

export interface FlowLine {
  sourceId: string
  kind: FlowKind
  label: string
  /** Signé : positif = entrée, négatif = sortie */
  amount: Cents
  /** Flux du mois de départ marqué "déjà passé" : affiché mais non compté */
  settled: boolean
  /** Montant prévu (signé) quand le montant de ce mois a été corrigé à la main */
  planned?: Cents
  /**
   * Montant saisi dans le sens inverse (ex. « +20 » sur une dépense = remboursement).
   * Comme toute ligne : pas coché = attendu (compté dans les prévisions),
   * coché = reçu et déjà dans le solde saisi.
   */
  reversed?: boolean
}

export interface MonthRow {
  month: MonthKey
  opening: Cents
  /** Solde de début prévu par le calcul, quand il a été remplacé par un solde saisi */
  plannedOpening?: Cents
  /** Mois en cours : solde de début reconstitué (le vrai solde du 1er n'a pas été saisi) */
  openingEstimated?: boolean
  incomes: Cents
  outflows: Cents // positif
  /** Reste du mois = entrées - sorties (peut être négatif) */
  net: Cents
  closing: Cents
  details: FlowLine[]
  /** Montants « + » saisis sur des dépenses (remboursements…) pas encore cochés : déjà comptés dans le solde prévu */
  expectedRefunds: Cents
  /** Libellés des grosses dépenses dont une échéance tombe ce mois-ci */
  plannedMarkers: string[]
}
