<template>
    <main>
        <section class="card">
            <div class="flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
                <div>
                    <h1 class="text-3xl font-bold mb-2">내 여행 방</h1>
                    <p class="text-muted-color">
                        함께 갈 사람들과 정보를 나누고 여행 일정을 만들어 보세요.
                    </p>
                </div>

                <div class="flex flex-wrap gap-3">
                    <Button
                        label="방 만들기"
                        icon="pi pi-plus"
                        disabled
                    />
                    <Button
                        label="코드로 참가"
                        icon="pi pi-sign-in"
                        severity="secondary"
                        outlined
                        disabled
                    />
                </div>
            </div>
        </section>

        <section class="card">
            <div class="flex flex-col items-center text-center py-16 px-4">
                <i
                    class="pi pi-map text-5xl text-primary mb-6"
                    aria-hidden="true"
                ></i>

                <h2 class="text-xl font-semibold mb-3">
                    함께 떠날 여행을 준비해 보세요
                </h2>

                <p class="text-muted-color max-w-lg leading-relaxed">
                    여행 방을 만들거나 초대 코드로 참가하면
                    이곳에서 참여 중인 여행을 확인할 수 있어요.
                </p>
            </div>
        </section>
    </main>
</template>