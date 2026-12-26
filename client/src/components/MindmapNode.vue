<template>
  <div class="mindmap-node-wrapper">
    <button
      type="button"
      class="mindmap-node"
      :class="[`kind-${node.kind || 'section'}`, { root: isRoot, actionable: node.page || node.target_id }]"
      @click.stop="$emit('node-click', node)"
    >
      <span class="node-label">{{ node.label }}</span>
      <span v-if="node.page" class="page-badge">PDF {{ node.page }}</span>
    </button>
    <div v-if="node.children?.length" class="mindmap-children">
      <div v-for="child in node.children" :key="child.id" class="mindmap-branch">
        <span class="mindmap-connector" aria-hidden="true" />
        <MindmapNode :node="child" :is-root="false" @node-click="value => $emit('node-click', value)" />
      </div>
    </div>
  </div>
</template>

<script setup>
defineProps({ node: { type: Object, required: true }, isRoot: { type: Boolean, default: true } })
defineEmits(['node-click'])
</script>

<style scoped>
.mindmap-node-wrapper { display: flex; align-items: center; gap: 18px; }
.mindmap-node { display: inline-flex; max-width: 330px; min-height: 42px; align-items: center; gap: 9px; padding: 9px 14px; border: 1.5px solid #cbd2f7; border-radius: 10px; background: #f7f8ff; color: #343b50; font: inherit; font-size: 13px; line-height: 1.45; text-align: left; }
.mindmap-node.root { min-width: 210px; justify-content: center; border-color: #6675e6; background: #6675e6; color: #fff; font-size: 15px; font-weight: 700; text-align: center; }
.mindmap-node.kind-summary { border-color: #f0cf79; background: #fff8df; color: #70571a; }
.mindmap-node.kind-point { border-color: #f2dba4; background: #fffdf5; }
.mindmap-node.actionable { cursor: pointer; transition: transform .16s, box-shadow .16s, border-color .16s; }
.mindmap-node.actionable:hover { transform: translateY(-2px); border-color: #7280e8; box-shadow: 0 6px 15px rgba(78,92,180,.15); }
.page-badge { flex: 0 0 auto; padding: 2px 6px; border-radius: 999px; background: rgba(101,116,232,.12); color: #5967cf; font-size: 10px; font-weight: 700; }
.mindmap-children { display: flex; flex-direction: column; gap: 9px; padding: 2px 0; }
.mindmap-branch { display: flex; align-items: center; gap: 8px; }
.mindmap-connector { width: 20px; height: 1.5px; background: #aab3ec; }
@media (max-width: 700px) { .mindmap-node-wrapper { align-items: flex-start; flex-direction: column; gap: 10px; }.mindmap-children { width: 100%; padding-left: 18px }.mindmap-branch { align-items: flex-start }.mindmap-connector { width: 12px; margin-top: 21px }.mindmap-node { max-width: min(330px, calc(100vw - 95px)); white-space: normal }.mindmap-node.root { min-width: 0 } }
</style>
