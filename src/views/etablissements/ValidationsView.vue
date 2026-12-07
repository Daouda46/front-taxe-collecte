<script setup lang="ts">
import { inject } from 'vue'
import { Check, X, MapPin, Phone, User, CalendarDays, ArrowRight } from '@lucide/vue'
import { adminApi } from '@/api'
import { messageErreur } from '@/api/client'
import { useListe } from '@/composables/liste'
import { useAuthStore } from '@/stores/auth'
import { useUiStore } from '@/stores/ui'
import { dateHeure, telephone, relatif } from '@/utils/format'
import PaginationBar from '@/components/ui/PaginationBar.vue'
import EmptyState from '@/components/ui/EmptyState.vue'
import LignesSquelette from '@/components/ui/LignesSquelette.vue'
import { FileCheck } from '@lucide/vue'
import type { EtablissementResume } from '@/types/api'

const auth = useAuthStore()
const ui = useUiStore()
const rafraichirCompteurs = inject('rafraichirCompteurs', () => {})
const { lignes, meta, chargement, charger, allerPage } = useListe(adminApi.enValidation, {}, { synchroUrl: false })

async function valider(e: EtablissementResume) {
  if (!(await ui.confirmer({ titre: 'Valider la déclaration', message: `Valider « ${e.nom} » (${e.code}) ? Les taxes commenceront à courir à la période en cours et le contribuable sera notifié.`, bouton: 'Valider' }))) return
  try { await adminApi.validerEtablissement(e.id); ui.succes('Déclaration validée.'); charger(); rafraichirCompteurs() } catch (err) { ui.erreur(messageErreur(err)) }
}

async function rejeter(e: EtablissementResume) {
  const motif = await ui.demanderTexte({ titre: 'Rejeter la déclaration', message: `Le contribuable sera informé du motif du rejet de « ${e.nom} ».`, bouton: 'Rejeter', danger: true, saisie: { label: 'Motif du rejet', placeholder: 'Doublon, activité inexacte, établissement introuvable…' } })
  if (!motif) return
  try { await adminApi.rejeterEtablissement(e.id, motif); ui.succes('Déclaration rejetée.'); charger(); rafraichirCompteurs() } catch (err) { ui.erreur(messageErreur(err)) }
}
</script>

<template>
  <div class="page">
    <div class="page-entete">
      <div>
        <h1>Déclarations à valider</h1>
        <p class="sous-titre">Établissements déclarés par les contribuables depuis l’application, en attente de vérification.</p>
      </div>
    </div>

    <LignesSquelette v-if="chargement && !lignes.length" />
    <EmptyState v-else-if="!lignes.length" :icone="FileCheck" titre="Rien à valider" message="Toutes les déclarations ont été traitées." />
    <div v-else class="grille g-2">
      <div v-for="e in lignes" :key="e.id" class="carte">
        <div class="carte-corps pile">
          <div class="ligne-entre" style="align-items: flex-start">
            <div>
              <h3>{{ e.nom }}</h3>
              <div class="petit muet"><span class="mono">{{ e.code }}</span> · {{ e.categorie?.libelle }}</div>
            </div>
            <span class="badge badge-bleu">Déclaré {{ relatif(e.date_recensement) }}</span>
          </div>
          <dl class="definitions">
            <dt><MapPin :size="14" /> Lieu</dt><dd>{{ e.quartier?.nom }}<span v-if="e.lieu"> — {{ e.lieu }}</span></dd>
            <dt><User :size="14" /> Propriétaire</dt><dd>{{ e.proprietaire.nom }}</dd>
            <dt><Phone :size="14" /> Téléphone</dt><dd>{{ telephone(e.proprietaire.telephone) }}</dd>
            <dt><CalendarDays :size="14" /> Déclaré le</dt><dd>{{ dateHeure(e.date_recensement) }}</dd>
            <dt>Compte</dt><dd>{{ e.contribuable?.nom || 'Non rattaché' }}</dd>
          </dl>
        </div>
        <div class="carte-pied" style="justify-content: space-between">
          <RouterLink class="btn btn-s btn-fantome" :to="{ name: 'etablissement', params: { id: e.id } }">Fiche <ArrowRight /></RouterLink>
          <div v-if="auth.peut('etablissements')" class="ligne">
            <button class="btn btn-s" @click="rejeter(e)"><X /> Rejeter</button>
            <button class="btn btn-s btn-primaire" @click="valider(e)"><Check /> Valider</button>
          </div>
        </div>
      </div>
    </div>
    <div class="carte mt-16" v-if="(meta?.pages ?? 0) > 1"><PaginationBar :meta="meta" @page="allerPage" /></div>
  </div>
</template>
