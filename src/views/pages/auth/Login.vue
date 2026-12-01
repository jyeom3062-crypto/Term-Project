<script setup>
import { ref } from 'vue';
import { useRouter } from 'vue-router';
import {
    createUserWithEmailAndPassword,
    signInWithEmailAndPassword
} from 'firebase/auth';
import { auth } from '@/firebase';

const router = useRouter();

const isSignup = ref(false);
const email = ref('');
const password = ref('');
const passwordConfirm = ref('');
const loading = ref(false);
const errorMessage = ref('');

function switchMode() {
    isSignup.value = !isSignup.value;
    password.value = '';
    passwordConfirm.value = '';
    errorMessage.value = '';
}

function getErrorMessage(code) {
    const messages = {
        'auth/invalid-email': '이메일 형식을 확인해 주세요.',
        'auth/email-already-in-use': '이미 가입된 이메일입니다.',
        'auth/weak-password': '비밀번호를 더 안전하게 설정해 주세요.',
        'auth/password-does-not-meet-requirements':
            '비밀번호가 설정된 보안 조건을 충족하지 않습니다.',
        'auth/invalid-credential': '이메일 또는 비밀번호를 확인해 주세요.',
        'auth/user-not-found': '이메일 또는 비밀번호를 확인해 주세요.',
        'auth/wrong-password': '이메일 또는 비밀번호를 확인해 주세요.',
        'auth/user-disabled': '사용이 중지된 계정입니다.',
        'auth/too-many-requests': '요청이 많습니다. 잠시 후 다시 시도해 주세요.',
        'auth/network-request-failed': '인터넷 연결을 확인해 주세요.'
    };

    return messages[code] ?? '처리하지 못했습니다. 잠시 후 다시 시도해 주세요.';
}

async function submit() {
    if (loading.value) return;

    errorMessage.value = '';

    if (!email.value.trim() || !password.value) {
        errorMessage.value = '이메일과 비밀번호를 입력해 주세요.';
        return;
    }

    if (isSignup.value) {
        if (password.value.length < 6) {
            errorMessage.value = '비밀번호는 6자 이상으로 입력해 주세요.';
            return;
        }

        if (password.value !== passwordConfirm.value) {
            errorMessage.value = '비밀번호가 일치하지 않습니다.';
            return;
        }
    }

    loading.value = true;

    try {
        if (isSignup.value) {
            await createUserWithEmailAndPassword(
                auth,
                email.value.trim(),
                password.value
            );
        } else {
            await signInWithEmailAndPassword(
                auth,
                email.value.trim(),
                password.value
            );
        }

        password.value = '';
        passwordConfirm.value = '';
        await router.replace('/');
    } catch (error) {
        errorMessage.value = getErrorMessage(error.code);
    } finally {
        loading.value = false;
    }
}
</script>

<template>
    <main class="min-h-screen flex items-center justify-center p-6">
        <section class="card w-full max-w-md">
            <div class="text-center mb-8">
                <i
                    class="pi pi-map text-4xl text-primary mb-4"
                    aria-hidden="true"
                ></i>

                <h1 class="text-3xl font-bold mb-2">여행 플래너</h1>

                <p class="text-muted-color">
                    {{ isSignup ? '계정을 만들고 함께 여행을 준비하세요.' : '로그인하고 여행 계획을 이어가세요.' }}
                </p>
            </div>

            <form class="flex flex-col gap-5" @submit.prevent="submit">
                <div>
                    <label for="email" class="block font-medium mb-2">
                        이메일
                    </label>
                    <InputText
                        id="email"
                        v-model.trim="email"
                        type="email"
                        autocomplete="username"
                        placeholder="name@example.com"
                        class="w-full"
                        :disabled="loading"
                        required
                    />
                </div>

                <div>
                    <label for="password" class="block font-medium mb-2">
                        비밀번호
                    </label>
                    <InputText
                        id="password"
                        v-model="password"
                        type="password"
                        :autocomplete="isSignup ? 'new-password' : 'current-password'"
                        class="w-full"
                        :disabled="loading"
                        required
                    />
                    <p v-if="isSignup" class="text-muted-color text-sm mt-2">
                        6자 이상으로 입력해 주세요.
                    </p>
                </div>

                <div v-if="isSignup">
                    <label for="password-confirm" class="block font-medium mb-2">
                        비밀번호 확인
                    </label>
                    <InputText
                        id="password-confirm"
                        v-model="passwordConfirm"
                        type="password"
                        autocomplete="new-password"
                        class="w-full"
                        :disabled="loading"
                        required
                    />
                </div>

                <p
                    v-if="errorMessage"
                    role="alert"
                    class="text-red-600 dark:text-red-400"
                >
                    {{ errorMessage }}
                </p>

                <Button
                    type="submit"
                    :label="isSignup ? '회원가입' : '로그인'"
                    :loading="loading"
                    :disabled="loading"
                    class="w-full"
                />

                <Button
                    type="button"
                    :label="isSignup ? '이미 계정이 있어요 · 로그인' : '계정이 없어요 · 회원가입'"
                    severity="secondary"
                    text
                    :disabled="loading"
                    @click="switchMode"
                />
            </form>
        </section>
    </main>
</template>