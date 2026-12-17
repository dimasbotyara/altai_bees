/**
 * 🎯 Модуль кастомного курсора с хвостом из эмодзи
 */

(function () {
    'use strict';

    // На сенсорных экранах и узких окнах оставляем системный курсор.
    const hasCoarsePointer = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
    if (hasCoarsePointer || window.innerWidth <= 768) return;

    const TRAIL_LENGTH = 15;
    const TRAIL_EMOJIS = ['🍯', '✨', '⭐', '🌟', '💛', '🐝', '🌸'];
    const cursorContainer = document.getElementById('cursor-trail');

    // Основной курсор
    const mainCursor = document.createElement('div');
    mainCursor.classList.add('custom-cursor');
    mainCursor.textContent = '🐝';
    document.body.appendChild(mainCursor);

    // Частицы хвоста
    class TrailParticle {
        constructor(index) {
            this.element = document.createElement('div');
            this.element.classList.add('cursor-dot');
            this.element.textContent = TRAIL_EMOJIS[index % TRAIL_EMOJIS.length];
            this.element.style.fontSize = `${1.2 - index * 0.06}rem`;
            cursorContainer.appendChild(this.element);

            this.x = 0;
            this.y = 0;
            this.targetX = 0;
            this.targetY = 0;
            this.delay = index * 3;
        }

        update(targetX, targetY) {
            this.targetX = targetX;
            this.targetY = targetY;

            // Keep every particle moving toward the pointer; a negative factor
            // makes the oldest particles accelerate away from it.
            const followFactor = Math.max(0.04, 0.15 - this.delay * 0.0025);
            this.x += (this.targetX - this.x) * followFactor;
            this.y += (this.targetY - this.y) * followFactor;

            this.element.style.transform = `translate(${this.x}px, ${this.y}px)`;
            this.element.style.opacity = 1 - (this.delay / (TRAIL_LENGTH * 3)) * 0.8;
        }

        // Мгновенный перенос в точку (без плавного догона)
        snapTo(x, y) {
            this.x = x;
            this.y = y;
            this.element.style.transform = `translate(${x}px, ${y}px)`;
        }
    }

    const trail = [];
    for (let i = 0; i < TRAIL_LENGTH; i++) {
        trail.push(new TrailParticle(i));
    }

    // Hide the custom cursor until the first real pointer position is known.
    mainCursor.style.opacity = '0';
    cursorContainer.style.opacity = '0';

    let cursorX = 0;
    let cursorY = 0;
    let moveTimeout;
    let prevPositions = Array.from({ length: TRAIL_LENGTH }, () => ({ x: 0, y: 0 }));

    // Курсор остаётся скрытым, пока мышь действительно не войдёт в страницу.
    let cursorVisible = false;

    document.addEventListener('mousemove', (e) => {
        cursorX = e.clientX;
        cursorY = e.clientY;

        // Если курсор был скрыт (вернулся в окно) — показываем
        if (!cursorVisible) showCursor();

        mainCursor.style.left = cursorX + 'px';
        mainCursor.style.top = cursorY + 'px';
        if (!mainCursor.classList.contains('cursor-hover')) {
            mainCursor.style.transform = 'translate(-50%, -50%) scale(1.2)';
        }

        clearTimeout(moveTimeout);
        moveTimeout = setTimeout(() => {
            if (!mainCursor.classList.contains('cursor-hover')) {
                mainCursor.style.transform = 'translate(-50%, -50%) scale(1)';
            }
        }, 100);
    });

    // Клик-эффект
    document.addEventListener('mousedown', () => {
        mainCursor.textContent = '💥';
        mainCursor.style.transform = 'translate(-50%, -50%) scale(0.7)';
        setTimeout(() => {
            mainCursor.textContent = '🐝';
            if (mainCursor.classList.contains('cursor-hover')) {
                mainCursor.style.transform = 'translate(-50%, -50%) scale(1.45)';
            } else {
                mainCursor.style.transform = 'translate(-50%, -50%) scale(1)';
            }
        }, 200);
    });

    // ============ УВЕЛИЧЕНИЕ КУРСОРА НА ИНТЕРАКТИВНЫХ ЭЛЕМЕНТАХ ============
    const HOVER_SELECTOR =
        'button, .card, .word, .fact-item, [data-word], .overlay-close, a, .overlay-content';

    document.addEventListener('mouseover', (e) => {
        if (e.target instanceof Element && e.target.closest(HOVER_SELECTOR)) {
            mainCursor.classList.add('cursor-hover');
        }
    });

    document.addEventListener('mouseout', (e) => {
        const target = e.target instanceof Element ? e.target.closest(HOVER_SELECTOR) : null;
        const relatedTarget = e.relatedTarget instanceof Element
            ? e.relatedTarget.closest(HOVER_SELECTOR)
            : null;

        if (target && !relatedTarget) {
            mainCursor.classList.remove('cursor-hover');
        }
    });

    // ============ СКРЫТИЕ КУРСОРА ПРИ ВЫХОДЕ ЗА ОКНО ============
    function hideCursor() {
        if (!cursorVisible) return;
        cursorVisible = false;
        document.body.classList.remove('custom-cursor-active');

        mainCursor.classList.remove('cursor-hover');
        mainCursor.style.opacity = '0';
        mainCursor.style.transform = 'translate(-50%, -50%) scale(0.6)';
        cursorContainer.style.opacity = '0';
    }

    function showCursor(event) {
        if (event && typeof event.clientX === 'number') {
            cursorX = event.clientX;
            cursorY = event.clientY;
            mainCursor.style.left = `${cursorX}px`;
            mainCursor.style.top = `${cursorY}px`;
        }

        if (cursorVisible) return;
        cursorVisible = true;
        document.body.classList.add('custom-cursor-active');

        mainCursor.style.opacity = '1';
        mainCursor.style.transform = 'translate(-50%, -50%) scale(1)';
        cursorContainer.style.opacity = '1';

        // Snap the trail to the re-entry point instead of drawing a line across the page.
        for (let i = 0; i < TRAIL_LENGTH; i++) {
            trail[i].snapTo(cursorX, cursorY);
        }
        prevPositions = Array.from({ length: TRAIL_LENGTH }, () => ({ x: cursorX, y: cursorY }));
    }

    // Main enter/leave events
    document.addEventListener('mouseleave', hideCursor);
    document.addEventListener('mouseenter', showCursor);

    // Fallback for browsers that do not report document mouseleave consistently.
    document.addEventListener('mouseout', (e) => {
        if ((!e.relatedTarget && !e.toElement) || e.relatedTarget === window || e.toElement === window) {
            hideCursor();
        }
    });

    window.addEventListener('blur', hideCursor);

    // Hide the cursor when the tab is not visible.
    document.addEventListener('visibilitychange', () => {
        if (document.hidden) hideCursor();
    });

    // ============ ОБНОВЛЕНИЕ ХВОСТА ============
    function updateTrail() {
        prevPositions.unshift({ x: cursorX, y: cursorY });
        if (prevPositions.length > TRAIL_LENGTH * 4) {
            prevPositions.pop();
        }

        if (cursorVisible) {
            trail.forEach((particle, index) => {
                const posIndex = Math.min(index * 3, prevPositions.length - 1);
                const pos = prevPositions[posIndex];
                particle.update(pos.x, pos.y);
            });
        }

        requestAnimationFrame(updateTrail);
    }

    updateTrail();

})();
