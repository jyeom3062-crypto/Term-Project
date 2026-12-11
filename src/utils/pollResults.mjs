export function countChoices(options, votes) {
    const counts = options.map(() => 0);

    for (const { choice } of votes) {
        if (Number.isInteger(choice) && choice >= 0 && choice < counts.length) {
            counts[choice] += 1;
        }
    }

    return counts;
}

export function leadingChoices(counts) {
    const highest = Math.max(0, ...counts);
    if (!highest) return [];
    return counts.flatMap((count, index) => count === highest ? [index] : []);
}
