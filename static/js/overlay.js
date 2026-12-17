/**
 * 📖 Модуль оверлея с определениями слов
 */

(function () {
    'use strict';

    const overlay = document.getElementById('overlay');
    const overlayTitle = document.getElementById('overlay-title');
    const overlayText = document.getElementById('overlay-text');
    const overlayEmojis = document.getElementById('overlay-emojis');
    const overlayClose = document.getElementById('overlay-close');

    const clickableWords = document.querySelectorAll('[data-word]');
    let audioContext;
    let activeRequestId = 0;
    let typewriterTimer = null;
    let previouslyFocusedElement = null;

    // Звуковой эффект жужжания
    function playBuzz() {
        try {
            const AudioContextClass = window.AudioContext || window.webkitAudioContext;
            if (!AudioContextClass) return;

            // Reuse one context rather than leaking a new one for every click.
            audioContext = audioContext || new AudioContextClass();
            const oscillator = audioContext.createOscillator();
            const gainNode = audioContext.createGain();

            oscillator.connect(gainNode);
            gainNode.connect(audioContext.destination);

            oscillator.type = 'sawtooth';
            oscillator.frequency.setValueAtTime(150, audioContext.currentTime);
            oscillator.frequency.exponentialRampToValueAtTime(300, audioContext.currentTime + 0.1);
            oscillator.frequency.exponentialRampToValueAtTime(100, audioContext.currentTime + 0.2);

            gainNode.gain.setValueAtTime(0.05, audioContext.currentTime);
            gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + 0.3);

            oscillator.start();
            oscillator.stop(audioContext.currentTime + 0.3);
        } catch (e) {
            // Web Audio API может быть недоступен
        }
    }

    function stopTypewriter() {
        if (typewriterTimer !== null) {
            clearTimeout(typewriterTimer);
            typewriterTimer = null;
        }
    }

    async function openOverlay(word, originEvent) {
        const requestId = ++activeRequestId;
        stopTypewriter();

        if (!overlay.classList.contains('active')) {
            previouslyFocusedElement = originEvent && originEvent.currentTarget
                ? originEvent.currentTarget
                : document.activeElement;
        }

        overlayTitle.textContent = 'Загрузка…';
        overlayText.textContent = 'Пчёлы ищут определение…';
        overlayEmojis.textContent = '🐝';
        overlay.classList.add('active');
        document.body.style.overflow = 'hidden';
        overlayClose.focus();
        playBuzz();

        // Конфетти из точки клика
        if (window.spawnConfetti && originEvent) {
            const rect = originEvent.currentTarget.getBoundingClientRect();
            window.spawnConfetti(
                rect.left + rect.width / 2,
                rect.top + rect.height / 2,
                60
            );
        }

        try {
            // cache-bust + no-store, чтобы всегда получать случайный вариант
            const url = `/api/definition/${encodeURIComponent(word)}?_=${Date.now()}`;
            const response = await fetch(url, { cache: 'no-store' });
            const data = await response.json();

            // Ignore a late response if the modal was closed or another word was opened.
            if (requestId !== activeRequestId) return;

            if (!response.ok || !data || data.error || typeof data.text !== 'string') {
                overlayTitle.textContent = '❌ Ошибка';
                overlayText.textContent = 'Слово не найдено!';
                overlayEmojis.textContent = '😢😢😢';
            } else {
                overlayTitle.textContent = data.title;
                overlayEmojis.textContent = data.emoji;
                typewriterEffect(overlayText, data.text);
            }
        } catch (err) {
            if (requestId !== activeRequestId) return;

            console.error('Ошибка загрузки:', err);
            overlayTitle.textContent = '🐝 Упс!';
            overlayText.textContent = 'Пчёлы съели данные. Попробуйте ещё раз!';
            overlayEmojis.textContent = '🐝🐝🐝';
        }
    }

    // Эффект печатания: отменяем предыдущую печать и не разрываем emoji-суррогаты.
    function typewriterEffect(element, text) {
        stopTypewriter();
        element.textContent = '';
        const characters = Array.from(text);
        let index = 0;
        const speed = 12;

        function type() {
            if (index >= characters.length) {
                typewriterTimer = null;
                return;
            }

            const character = characters[index++];
            element.textContent += character;
            typewriterTimer = setTimeout(type, character === ' ' ? speed / 2 : speed);
        }

        type();
    }

    function closeOverlay() {
        activeRequestId++;
        stopTypewriter();
        overlay.classList.remove('active');
        document.body.style.overflow = '';

        const focusTarget = previouslyFocusedElement;
        previouslyFocusedElement = null;
        if (focusTarget && focusTarget.isConnected && typeof focusTarget.focus === 'function') {
            focusTarget.focus();
        }

        if (window.spawnConfetti) {
            window.spawnConfetti(window.innerWidth / 2, window.innerHeight / 2, 40);
        }
    }

    // The clickable cards/words use button roles, so support Enter and Space.
    clickableWords.forEach(el => {
        el.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            const word = el.getAttribute('data-word');
            openOverlay(word, e);
        });

        el.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' && !e.repeat) {
                e.preventDefault();
                el.click();
            } else if (e.key === ' ') {
                e.preventDefault();
            }
        });

        el.addEventListener('keyup', (e) => {
            if (e.key === ' ' && document.activeElement === el) {
                e.preventDefault();
                el.click();
            }
        });
    });

    overlayClose.addEventListener('click', closeOverlay);

    overlay.addEventListener('click', (e) => {
        if (e.target === overlay) {
            closeOverlay();
        }
    });

    overlay.addEventListener('keydown', (e) => {
        if (e.key !== 'Tab' || !overlay.classList.contains('active')) return;

        const focusableElements = overlay.querySelectorAll(
            'button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), ' +
            'textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
        );
        if (focusableElements.length === 0) {
            e.preventDefault();
            overlay.focus();
            return;
        }

        const first = focusableElements[0];
        const last = focusableElements[focusableElements.length - 1];
        if (e.shiftKey && document.activeElement === first) {
            e.preventDefault();
            last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
            e.preventDefault();
            first.focus();
        }
    });

    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && overlay.classList.contains('active')) {
            closeOverlay();
        }
    });

    // ============ ПАСХАЛКА: Код Конами ============
    const konamiCode = [
        'ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown',
        'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight',
        'KeyB', 'KeyA'
    ];
    let konamiIndex = 0;

    document.addEventListener('keydown', (e) => {
        if (e.code === konamiCode[konamiIndex]) {
            konamiIndex++;
            if (konamiIndex === konamiCode.length) {
                konamiIndex = 0;
                document.body.style.animation = 'rainbow 1s linear infinite';
                if (window.spawnConfetti) {
                    for (let i = 0; i < 10; i++) {
                        setTimeout(() => {
                            window.spawnConfetti(
                                Math.random() * window.innerWidth,
                                                 Math.random() * window.innerHeight,
                                                 30
                            );
                        }, i * 200);
                    }
                }
                setTimeout(() => {
                    document.body.style.animation = '';
                }, 5000);
            }
        } else {
            konamiIndex = 0;
        }
    });

    // ============ ДВОЙНОЙ КЛИК — ДОЖДЬ ИЗ ПЧЁЛ ============
    document.addEventListener('dblclick', (e) => {
        const emojis = ['🐝', '🍯', '🌸', '🏔️', '⭐', '🌻', '💛'];
        for (let i = 0; i < 20; i++) {
            const emoji = document.createElement('div');
            emoji.textContent = emojis[Math.floor(Math.random() * emojis.length)];
            emoji.style.position = 'fixed';
            emoji.style.left = e.clientX + 'px';
            emoji.style.top = e.clientY + 'px';
            emoji.style.fontSize = `${Math.random() * 2 + 1}rem`;
            emoji.style.pointerEvents = 'none';
            emoji.style.zIndex = '9997';
            emoji.style.transition = 'all 1.5s ease-out';
            document.body.appendChild(emoji);

            requestAnimationFrame(() => {
                emoji.style.transform =
                `translate(${(Math.random() - 0.5) * 300}px, ${(Math.random() - 0.5) * 300}px) rotate(${Math.random() * 720}deg)`;
                emoji.style.opacity = '0';
            });

            setTimeout(() => emoji.remove(), 1500);
        }
    });

})();
