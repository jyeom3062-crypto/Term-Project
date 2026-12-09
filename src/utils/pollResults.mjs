export function countChoices(options, votes) {
    const counts = options.map(() => 0);

    for (const { choice } of votes) {
        if (Number.isInteger(choice) && choice >= 0 && choice < counts.length) {
            counts[choice] += 1;
        }
    }

    return counts;
}
