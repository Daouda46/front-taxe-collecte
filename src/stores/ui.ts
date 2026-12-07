import { defineStore } from 'pinia'
import { ref } from 'vue'

export type TypeToast = 'succes' | 'erreur' | 'info'
export interface Toast { id: number; message: string; type: TypeToast }

export interface OptionsConfirmation {
  titre?: string
  message?: string
  bouton?: string
  danger?: boolean
  /** Demande un texte (ex. motif) : la promesse renvoie alors ce texte. */
  saisie?: { label?: string; placeholder?: string; requise?: boolean; valeur?: string; multiligne?: boolean; type?: string }
}
export type ReponseConfirmation = boolean | string
interface Confirmation extends OptionsConfirmation { titre: string; bouton: string; resolve: (v: ReponseConfirmation) => void }

/** Notifications éphémères (toasts) et boîte de confirmation. */
export const useUiStore = defineStore('ui', () => {
  const toasts = ref<Toast[]>([])
  const confirmation = ref<Confirmation | null>(null)
  const menuOuvert = ref(false)
  let n = 0

  function notifier(message: string, type: TypeToast = 'succes', duree = 4000): void {
    const id = ++n
    toasts.value.push({ id, message, type })
    setTimeout(() => fermer(id), duree)
  }
  const succes = (m: string) => notifier(m, 'succes')
  const erreur = (m: string) => notifier(m, 'erreur', 6000)
  const info = (m: string) => notifier(m, 'info')

  function fermer(id: number): void {
    toasts.value = toasts.value.filter((t) => t.id !== id)
  }

  /**
   * Demande une confirmation. Options : titre, message, bouton, danger (bool),
   * saisie: { label, placeholder, requise } pour demander un motif.
   * Renvoie false si annulé, le texte saisi si une saisie est demandée, sinon true.
   */
  function confirmer(options: OptionsConfirmation): Promise<ReponseConfirmation> {
    return new Promise<ReponseConfirmation>((resolve) => {
      confirmation.value = { titre: 'Confirmer', bouton: 'Confirmer', ...options, resolve }
    })
  }

  /** Demande un texte (motif, nombre…) : renvoie le texte saisi, ou null si annulé. */
  async function demanderTexte(options: OptionsConfirmation & { saisie: NonNullable<OptionsConfirmation['saisie']> }): Promise<string | null> {
    const r = await confirmer(options)
    return typeof r === 'string' ? r : null
  }

  function repondre(valeur: ReponseConfirmation): void {
    confirmation.value?.resolve(valeur)
    confirmation.value = null
  }

  return { toasts, confirmation, menuOuvert, notifier, succes, erreur, info, fermer, confirmer, demanderTexte, repondre }
})
