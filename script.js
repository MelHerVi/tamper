// ==UserScript==
// @name         Lucca Auto-Fill Intelligent 3.6
// @namespace    http://tampermonkey.net/
// @version      3.6
// @description  Rellena semana y modo verano sin sobreescribir datos existentes
// @author       Yisuskraistein
// @match        https://*.ilucca.net/timmi-timesheet/*
// @grant        none
// ==/UserScript==

(function() {
    'use strict';

    const SCHEDULE = {
        mon_thu: [
            { label: 'Mañana 1', start: '08:00', end: '10:30' },
            { label: 'Mañana 2', start: '10:50', end: '14:10' },
            { label: 'Tarde', start: '15:00', end: '17:30' }
        ],
        fri: [
            { label: 'Viernes', start: '08:00', end: '15:00' }
        ],
        summer: [
            { label: 'Verano', start: '08:00', end: '15:00' }
        ]
    };

    const SELECTORS = {
        DAY_CONTAINER: 'tt-attendance-table-day-entries',
        INPUT_TIME: 'input.tt-timePicker-fieldset-group-textfield-input',
        ADD_BUTTON: 'button.planning-item-content-button',
        ENTRIE_ROW: '.attendanceEntrie',
        PLANNING_ITEM: '.planning-item',
        ABSENCE: 'tt-attendance-leave'
    };

    const sleep = ms => new Promise(r => setTimeout(r, ms));

    async function forceType(element, value) {
        if (!element) return;
        if (element.value.trim() === value) return;

        const parentLabel = element.closest('label');
        if (parentLabel) parentLabel.click();

        element.focus();
        await sleep(40);
        element.select();
        document.execCommand('delete', false, null);
        document.execCommand('insertText', false, value);

        element.dispatchEvent(new Event('input', { bubbles: true }));
        element.dispatchEvent(new Event('change', { bubbles: true }));
        element.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));

        await sleep(40);
        element.blur();
    }

    async function processDay(dayIndex) {
        const dayContainer = Array.from(document.querySelectorAll(SELECTORS.DAY_CONTAINER)).find(el => {
            const order = el.style.getPropertyValue('--planning-item-column-order');
            return order && order.trim() == dayIndex.toString();
        });

        if (!dayContainer) return;

        const planningItem = dayContainer.closest(SELECTORS.PLANNING_ITEM);
        const hasAbsence = dayContainer.querySelector(SELECTORS.ABSENCE);

        if (
            planningItem &&
            (planningItem.classList.contains('mod-off') ||
             planningItem.classList.contains('mod-outsideTimesheet'))
        ) return;

        if (hasAbsence) return;

        const daySchedule = (dayIndex === 5)
            ? SCHEDULE.fri
            : SCHEDULE.mon_thu;

        for (let i = 0; i < daySchedule.length; i++) {
            const slot = daySchedule[i];
            let rows = Array.from(dayContainer.querySelectorAll(SELECTORS.ENTRIE_ROW));

            if (rows.length <= i) {
                const addBtn = Array.from(dayContainer.querySelectorAll(SELECTORS.ADD_BUTTON))
                    .find(b => b.innerText.toLowerCase().includes('añadir'));

                if (addBtn) {
                    addBtn.click();
                    await sleep(800);
                    rows = Array.from(dayContainer.querySelectorAll(SELECTORS.ENTRIE_ROW));
                }
            }

            const currentRow = rows[i];
            if (!currentRow) continue;

            const inputs = currentRow.querySelectorAll(SELECTORS.INPUT_TIME);

            if (inputs.length >= 4) {
                const [sH, sM] = slot.start.split(':');
                const [eH, eM] = slot.end.split(':');

                const currentVals = Array.from(inputs).map(inp => inp.value.trim());

                if (
                    currentVals[0] === sH &&
                    currentVals[1] === sM &&
                    currentVals[2] === eH &&
                    currentVals[3] === eM
                ) continue;

                await forceType(inputs[0], sH);
                await forceType(inputs[1], sM);
                await forceType(inputs[2], eH);
                await forceType(inputs[3], eM);

                await sleep(150);
            }
        }
    }

    // 🌞 MODO VERANO (FIXADO)
    async function processDaySummer(dayIndex) {
        const dayContainer = Array.from(document.querySelectorAll(SELECTORS.DAY_CONTAINER)).find(el => {
            const order = el.style.getPropertyValue('--planning-item-column-order');
            return order && order.trim() == dayIndex.toString();
        });

        if (!dayContainer) return;

        const planningItem = dayContainer.closest(SELECTORS.PLANNING_ITEM);
        const hasAbsence = dayContainer.querySelector(SELECTORS.ABSENCE);

        if (
            planningItem &&
            (planningItem.classList.contains('mod-off') ||
             planningItem.classList.contains('mod-outsideTimesheet'))
        ) return;

        if (hasAbsence) return;

        let rows = Array.from(dayContainer.querySelectorAll(SELECTORS.ENTRIE_ROW));

        if (rows.length === 0) {
            const addBtn = Array.from(dayContainer.querySelectorAll(SELECTORS.ADD_BUTTON))
                .find(b => b.innerText.toLowerCase().includes('añadir'));

            if (addBtn) {
                addBtn.click();
                await sleep(800);
                rows = Array.from(dayContainer.querySelectorAll(SELECTORS.ENTRIE_ROW));
            }
        }

        const slot = SCHEDULE.summer[0];
        const currentRow = rows[0];

        if (!currentRow) return;

        const inputs = currentRow.querySelectorAll(SELECTORS.INPUT_TIME);

        if (inputs.length >= 4) {
            const [sH, sM] = slot.start.split(':');
            const [eH, eM] = slot.end.split(':');

            const currentVals = Array.from(inputs).map(inp => inp.value.trim());

            // 🔥 FIX IMPORTANTE: no sobrescribir si ya está igual
            if (
                currentVals[0] === sH &&
                currentVals[1] === sM &&
                currentVals[2] === eH &&
                currentVals[3] === eM
            ) return;

            await forceType(inputs[0], sH);
            await forceType(inputs[1], sM);
            await forceType(inputs[2], eH);
            await forceType(inputs[3], eM);
        }
    }

    async function fillAllWeek() {
        const btn = document.getElementById('btn-fill-week');

        if (btn) {
            btn.innerText = '⏳ Trabajando...';
            btn.disabled = true;
        }

        for (let day = 1; day <= 5; day++) {
            await processDay(day);
            await sleep(300);
        }

        if (btn) {
            btn.innerText = '⚡ Rellenar Semana';
            btn.disabled = false;
        }
    }

    async function fillSummerWeek() {
        const btn = document.getElementById('btn-fill-summer');

        if (btn) {
            btn.innerText = '⏳ Modo verano...';
            btn.disabled = true;
        }

        for (let day = 1; day <= 5; day++) {
            await processDaySummer(day);
            await sleep(300);
        }

        if (btn) {
            btn.innerText = '☀️ Rellenar Verano';
            btn.disabled = false;
        }
    }

    function createUI() {
        if (document.getElementById('lucca-panel')) return;

        const panel = document.createElement('div');
        panel.id = 'lucca-panel';

        Object.assign(panel.style, {
            position: 'fixed',
            bottom: '80px',
            right: '10px',
            zIndex: '10000',
            backgroundColor: '#2c3e50',
            padding: '15px',
            borderRadius: '12px',
            display: 'flex',
            flexDirection: 'column',
            gap: '8px',
            boxShadow: '0 6px 12px rgba(0,0,0,0.3)',
            minWidth: '160px'
        });

        const title = document.createElement('div');
        title.innerText = '🤖 Lucca Smart 3.6';
        Object.assign(title.style, {
            color: '#ecf0f1',
            textAlign: 'center',
            fontSize: '12px'
        });

        panel.appendChild(title);

        const btnAll = document.createElement('button');
        btnAll.id = 'btn-fill-week';
        btnAll.innerText = '⚡ Rellenar Semana';

        Object.assign(btnAll.style, {
            padding: '10px',
            cursor: 'pointer',
            backgroundColor: '#e67e22',
            color: 'white',
            border: 'none',
            borderRadius: '4px',
            fontWeight: 'bold'
        });

        btnAll.onclick = fillAllWeek;
        panel.appendChild(btnAll);

        const btnToday = document.createElement('button');
        btnToday.innerText = 'Rellenar Hoy';

        Object.assign(btnToday.style, {
            padding: '6px',
            cursor: 'pointer',
            backgroundColor: '#27ae60',
            color: 'white',
            border: 'none',
            borderRadius: '4px',
            fontSize: '11px'
        });

        btnToday.onclick = () => {
            const today = new Date().getDay();
            if (today >= 1 && today <= 5) processDay(today);
            else alert("Hoy es fin de semana");
        };

        panel.appendChild(btnToday);

        const btnSummer = document.createElement('button');
        btnSummer.id = 'btn-fill-summer';
        btnSummer.innerText = '☀️ Rellenar Verano';

        Object.assign(btnSummer.style, {
            padding: '6px',
            cursor: 'pointer',
            backgroundColor: '#f39c12',
            color: 'white',
            border: 'none',
            borderRadius: '4px',
            fontSize: '11px'
        });

        btnSummer.onclick = fillSummerWeek;

        panel.appendChild(btnSummer);

        document.body.appendChild(panel);
    }

    setTimeout(createUI, 2000);

})();