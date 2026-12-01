<script setup>
import { ref, computed, watch, inject, nextTick, onBeforeUnmount } from 'vue';
import { useI18n } from 'vue-i18n';
import { useStore } from 'dashboard/composables/store';
import { useAlert } from 'dashboard/composables';
import { resolveStage } from 'dashboard/routes/dashboard/kanban/config/stages';
import { KANBAN_VIEW_STATE_KEY } from 'dashboard/routes/dashboard/kanban/composables/useKanbanViewState';

import KanbanColumn from './KanbanColumn.vue';
import KanbanCardDrawer from './KanbanCardDrawer.vue';
import LostReasonDialog from './LostReasonDialog.vue';

const props = defineProps({
  // Registros já filtrados/ordenados pela toolbar da página.
  records: {
    type: Array,
    default: () => [],
  },
  // Etapas da caixa ativa (Fase B): [{ id, name, slug, color, position, locked }].
  stages: {
    type: Array,
    default: () => [],
  },
  inboxNames: {
    type: Object,
    default: () => ({}),
  },
  // 'comercial' | 'operacional' — repassado às colunas/cards.
  kanbanType: {
    type: String,
    default: 'comercial',
  },
});

const store = useStore();
const { t } = useI18n();

const localColumns = ref([]);
const isDragging = ref(false);

// Desfecho (ganho/perdido) marcado dentro do card.
const lostDialogRef = ref(null);
const pendingLost = ref(null);

// Estado do drawer de detalhe.
const selectedConversationId = ref(null);
const drawerIntent = ref('detail');
const isDrawerOpen = ref(false);
// Histórico do número (atendimentos anteriores) do card selecionado: fica no
// registro agrupado do board, não no store, então o levamos para o drawer.
const selectedGroupHistory = ref([]);
const selectedGroupCount = ref(1);

const stageSlugs = computed(() => props.stages.map(stage => stage.slug));

const rebuildColumns = () => {
  const slugs = stageSlugs.value;
  localColumns.value = props.stages.map(stage => ({
    stage: { value: stage.slug, label: stage.name, color: stage.color },
    cards: props.records.filter(
      record => resolveStage(record, slugs) === stage.slug
    ),
  }));
};

// Reconstrói quando as etapas OU o conjunto/ordem de registros mudam (fetch,
// filtro, ordenação, reconfiguração de etapas, desfecho), nunca em atualização
// de atributo em memória — evita "piscar" o card após o drop.
const columnsSignature = computed(
  () =>
    `${stageSlugs.value.join(',')}|${props.records
      .map(record => record.id)
      .join(',')}`
);
watch(columnsSignature, rebuildColumns, { immediate: true });

// ---- Posição de rolagem / card âncora -------------------------------------
// A página persiste o estado de trabalho (por conta + usuário). Aqui salvamos a
// rolagem horizontal do board e, ao montar com cards, restauramos a posição e
// levamos a tela até o card clicado antes de abrir a conversa (destacado por
// alguns segundos). Card que sumiu (resolvido, movido, sem permissão) só
// mantém a rolagem salva — sem erro nem salto arbitrário.
const viewState = inject(KANBAN_VIEW_STATE_KEY, null);
const scrollerRef = ref(null);
const highlightedId = ref(null);
let highlightTimer = null;
let restored = false;

const onScroll = () => {
  if (!viewState || !scrollerRef.value) return;
  viewState.state.scroll.boardLeft = scrollerRef.value.scrollLeft;
};

const restorePosition = async () => {
  if (restored || !viewState || !props.records.length) return;
  restored = true;
  await nextTick();
  const scroller = scrollerRef.value;
  if (scroller) scroller.scrollLeft = viewState.state.scroll.boardLeft || 0;

  const anchorId = viewState.consumeAnchor('card');
  if (!anchorId) return;
  const element = scroller?.querySelector(`[data-kanban-card="${anchorId}"]`);
  if (!element) return;
  element.scrollIntoView({ block: 'center', inline: 'nearest' });
  highlightedId.value = anchorId;
  highlightTimer = setTimeout(() => {
    highlightedId.value = null;
  }, 2500);
};

watch(() => props.records.length, restorePosition, { immediate: true });

onBeforeUnmount(() => {
  if (highlightTimer) clearTimeout(highlightTimer);
});

const persistStage = async (conversation, stage) => {
  try {
    await store.dispatch('kanban/changeStage', {
      conversationId: conversation.id,
      stage,
    });
  } catch {
    rebuildColumns();
    useAlert(t('KANBAN.ERRORS.UPDATE_STAGE'));
  }
};

// "Mover para etapa…" (menu do card e drawer): mesma persistência do arraste.
// No arraste, o vuedraggable já moveu o card na lista; aqui só o atributo
// muda e a assinatura das colunas não, então, depois de a página recalcular os
// registros, reconstruímos as colunas para o card aparecer na etapa nova. Em
// seguida, o foco vai para o card na coluna nova (quem usa teclado não se perde).
const moveCard = async ({ conversation, stage }) => {
  await persistStage(conversation, stage);
  await nextTick();
  rebuildColumns();
  await nextTick();
  const card = scrollerRef.value?.querySelector(
    `[data-kanban-card="${conversation.id}"]`
  );
  card?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  card?.focus();
};

const handleChange = (stageValue, event) => {
  // Só reagimos ao card que ENTRA numa coluna (destino).
  if (!event.added) return;
  persistStage(event.added.element, stageValue);
};

const markOutcome = async (conversation, kind, extra = {}) => {
  try {
    await store.dispatch('kanban/markOutcome', {
      conversationId: conversation.id,
      kind,
      ...extra,
    });
  } catch {
    useAlert(t('KANBAN.ERRORS.UPDATE_OUTCOME'));
  }
};

const onWon = conversation => markOutcome(conversation, 'won');

const onLost = conversation => {
  pendingLost.value = conversation;
  lostDialogRef.value.open();
};

const onLostSubmit = ({ reason, comment }) => {
  const conversation = pendingLost.value;
  pendingLost.value = null;
  markOutcome(conversation, 'lost', { reason, comment });
};

const onLostCancel = () => {
  pendingLost.value = null;
};

const openDrawer = ({ conversation, intent }) => {
  selectedConversationId.value = conversation.id;
  selectedGroupHistory.value = conversation.groupHistory || [];
  selectedGroupCount.value = conversation.groupCount || 1;
  drawerIntent.value = intent || 'detail';
  isDrawerOpen.value = true;
};
</script>

<template>
  <div class="flex flex-col min-h-0">
    <div
      ref="scrollerRef"
      class="flex flex-col flex-1 min-h-0 gap-3 px-3 pt-3 pb-24 overflow-y-auto md:flex-row md:pb-3 md:overflow-x-auto"
      @scroll.passive="onScroll"
    >
      <KanbanColumn
        v-for="column in localColumns"
        :key="column.stage.value"
        :stage="column.stage"
        :cards="column.cards"
        :inbox-names="inboxNames"
        :kanban-type="kanbanType"
        :is-dragging="isDragging"
        :highlighted-id="highlightedId"
        :stages="stages"
        @change="handleChange(column.stage.value, $event)"
        @drag-start="isDragging = true"
        @drag-end="isDragging = false"
        @open="openDrawer"
        @won="onWon"
        @lost="onLost"
        @move="moveCard"
      />
    </div>

    <LostReasonDialog
      ref="lostDialogRef"
      @submit="onLostSubmit"
      @cancel="onLostCancel"
    />

    <KanbanCardDrawer
      v-model:open="isDrawerOpen"
      :conversation-id="selectedConversationId"
      :intent="drawerIntent"
      :inbox-names="inboxNames"
      :group-history="selectedGroupHistory"
      :group-count="selectedGroupCount"
      :stages="stages"
      @move="moveCard"
    />
  </div>
</template>
