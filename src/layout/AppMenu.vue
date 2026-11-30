<script setup>
import AppMenuItem from './AppMenuItem.vue';

const model = [
    {
        label: '여행 계획',
        items: [
            {
                label: '내 여행 방',
                icon: 'pi pi-fw pi-home',
                to: '/'
            }
        ]
    }
];
</script>

<template>
    <ul class="layout-menu">
        <app-menu-item
            v-for="(item, index) in model"
            :key="item.label"
            :item="item"
            :index="index"
        />
    </ul>
</template>