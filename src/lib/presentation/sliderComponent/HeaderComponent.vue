<script setup lang="ts">

const props = defineProps<{
    headerText: string,
    headerValue: string
}>()

</script>

<template>

    <div class="header__readout">
        <div class="header__settings">
            <slot name="settings"></slot>
        </div>
        <span class="header__readout-label header__text"> {{ props.headerText }}</span>
        <span class="header__readout-value header__text">
            <slot name="value">{{ props.headerValue }}</slot>
        </span>
    </div>

</template>


<style scoped>
.header__readout {
    position: relative;
    display: flex;
    flex-direction: column;
    padding: 3px 8px;
    box-sizing: border-box;
    justify-content: space-evenly;
    text-align: center;
    width : 100%;
    min-width: 0;
    border: 1px solid var(--ui-panel-border);
    background: var(--ui-panel-surface);
    font-family: var(--ui-font);
}

.header__settings {
    position: absolute;
    top: 2px;
    right: 2px;
    display: flex;
    z-index: 1;
}

.header__text {
    font-size: 12px;
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
}

.header__readout-label {
    color: var(--ui-text-muted);
}

.header__readout-value {
    color: var(--ui-text-primary);
    font-variant-numeric: tabular-nums;
}
</style>
