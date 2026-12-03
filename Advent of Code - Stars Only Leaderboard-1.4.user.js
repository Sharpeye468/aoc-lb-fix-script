
// ==UserScript==
// @name         Advent of Code - Stars Only Leaderboard
// @namespace    https://adventofcode.com/
// @version      1.4.1
// @updateURL    https://raw.githubusercontent.com/Sharpeye468/aoc-lb-fix-script/main/Advent%20of%20Code%20-%20Stars%20Only%20Leaderboard-1.4.user.js
// @downloadURL  https://raw.githubusercontent.com/Sharpeye468/aoc-lb-fix-script/main/Advent%20of%20Code%20-%20Stars%20Only%20Leaderboard-1.4.user.js
// @description  Sort private leaderboards by stars, randomize ties, and show competition rankings.
// @match        https://adventofcode.com/*/leaderboard/private/view/*
// @run-at       document-idle
// @grant        none
// ==/UserScript==

(() => {
    'use strict';

    // --------------------------------------------------
    // Configuration
    // --------------------------------------------------

    const CONFIG = {
        forceStarOrder: true,
        shuffleTies: true,
        showCompetitionRanks: true
    };

    if (!/^\/\d{4}\/leaderboard\/private\/view\/\d+\/?$/.test(location.pathname)) {
        return;
    }

    // --------------------------------------------------
    // 1. Force star ordering
    // --------------------------------------------------

    if (CONFIG.forceStarOrder) {
        const url = new URL(location.href);

        if (url.searchParams.get('order') !== 'stars') {
            url.searchParams.set('order', 'stars');
            location.replace(url.toString());
            return;
        }
    }

    // --------------------------------------------------
    // 2. Find leaderboard rows
    // --------------------------------------------------

    const rows = [...document.querySelectorAll('.privboard-row')]
        .filter(row =>
            row.querySelector('.star-count') &&
            row.querySelector('.privboard-name')
        );

    if (!rows.length) {
        console.warn('[AoC] No leaderboard members found.');
        return;
    }

    // --------------------------------------------------
    // 3. Read existing star counts
    // --------------------------------------------------

    const members = rows.map(row => {
        const scoreText = row.querySelector('.star-count')
            .textContent.trim();

        const match = scoreText.match(/^(\d+)\s*\*/);

        if (!match) return null;

        return {
            row,
            stars: Number(match[1])
        };
    });

    if (members.some(member => member === null)) {
        console.warn('[AoC] Could not read all star counts.');
        return;
    }

    const parent = members[0].row.parentElement;

    if (members.some(member => member.row.parentElement !== parent)) {
        console.warn('[AoC] Leaderboard rows have different parents.');
        return;
    }

    // --------------------------------------------------
    // 4. Shuffle using Fisher-Yates
    // --------------------------------------------------

    function shuffle(array) {
        for (let i = array.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [array[i], array[j]] = [array[j], array[i]];
        }

        return array;
    }

    // --------------------------------------------------
    // 5. Group members by star count
    // --------------------------------------------------

    const groups = new Map();

    for (const member of members) {
        if (!groups.has(member.stars)) {
            groups.set(member.stars, []);
        }

        groups.get(member.stars).push(member);
    }

    const starCounts = [...groups.keys()]
        .sort((a, b) => b - a);

    const orderedMembers = [];

    for (const stars of starCounts) {
        let group = [...groups.get(stars)];

        if (CONFIG.shuffleTies) {
            group = shuffle(group);
        }

        orderedMembers.push(...group);
    }

    // --------------------------------------------------
    // 6. Standardize rank elements and assign rankings
    // --------------------------------------------------

    const rankWidth = `${String(orderedMembers.length).length + 1}ch`;

    for (let i = 0; i < orderedMembers.length; i++) {
        const member = orderedMembers[i];
        const row = member.row;
        const score = row.querySelector('.star-count');

        let position = row.querySelector('.privboard-position');

        // Create a position element if one doesn't exist.
        if (!position) {
            position = document.createElement('span');
            position.className = 'privboard-position';
        }

        // Remove all whitespace-only text nodes before the score.
        for (let node = row.firstChild; node && node !== score;) {
            const next = node.nextSibling;

            if (node.nodeType === Node.TEXT_NODE && !node.textContent.trim()) {
                node.remove();
            }

            node = next;
        }

        // Standardize the order: position, one space, score.
        row.insertBefore(position, score);
        row.insertBefore(document.createTextNode(' '), score);

        // Give every row exactly the same position width.
        position.style.display = 'inline-block';
        position.style.width = rankWidth;
        position.style.textAlign = 'right';
        position.style.boxSizing = 'border-box';

        // Competition ranking: only first member of each group gets a rank.
        const isFirstInGroup =
            i === 0 ||
            member.stars !== orderedMembers[i - 1].stars;

        position.textContent = CONFIG.showCompetitionRanks && isFirstInGroup
            ? `${i + 1})`
            : '';
    }

    // --------------------------------------------------
    // 7. Reorder the actual HTML elements
    // --------------------------------------------------

    const anchor = document.createComment('AoC leaderboard anchor');

    parent.insertBefore(anchor, members[0].row);

    const fragment = document.createDocumentFragment();

    for (const member of orderedMembers) {
        fragment.appendChild(member.row);
    }

    parent.replaceChild(fragment, anchor);

    console.info(
        `[AoC] Updated leaderboard: ${members.length} members, ` +
        `${starCounts.length} star groups.`
    );

})();
