import { auth } from '@/firebase';
import AppLayout from '@/layout/AppLayout.vue';
import { createRouter, createWebHashHistory } from 'vue-router';

const router = createRouter({
    history: createWebHashHistory(import.meta.env.BASE_URL),
    routes: [
        {
            path: '/auth/login',
            name: 'login',
            component: () => import('@/views/pages/auth/Login.vue')
        },
        {
            path: '/',
            component: AppLayout,
            meta: { requiresAuth: true },
            children: [
                {
                    path: '',
                    name: 'dashboard',
                    component: () => import('@/views/Dashboard.vue')
                },
                {
                    path: 'rooms/:roomId',
                    name: 'room',
                    component: () => import('@/views/rooms/RoomView.vue')
                }
            ]
        },
        {
            path: '/:pathMatch(.*)*',
            redirect: '/'
        }
    ]
});

router.beforeEach(async (to) => {
    // 새로고침 시 기존 로그인 상태가 복원될 때까지 기다린다.
    await auth.authStateReady();

    if (to.meta.requiresAuth && !auth.currentUser) {
        return { name: 'login' };
    }

    if (to.name === 'login' && auth.currentUser) {
        return { name: 'dashboard' };
    }

    return true;
});

export default router;