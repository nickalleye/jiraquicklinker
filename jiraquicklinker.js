// ==UserScript==
// @name         Jira Quick Linker (with Local History)
// @version      1.0.0
// @description  Quick ticket linker through REST API with history support
// ==/UserScript==

(function() {
    'use strict';

    const STORAGE_KEY = 'jira_quick_linker_history';
    const COLLAPSED_KEY = 'jira_quick_linker_collapsed';

    // Additional functions for local database (localStorage)
    function getHistory() {
        try {
            return JSON.parse(localStorage.getItem(STORAGE_KEY)) || [];
        } catch (e) {
            return [];
        }
    }

    function saveToHistory(key, summary) {
        let history = getHistory();
        history = history.filter(item => item.key !== key);
        history.unshift({ key, summary });
        localStorage.setItem(STORAGE_KEY, JSON.stringify(history));
    }

    function removeFromHistory(key) {
        let history = getHistory();
        history = history.filter(item => item.key !== key);
        localStorage.setItem(STORAGE_KEY, JSON.stringify(history));
    }

    async function createLinkPanel() {
        if (document.getElementById('jira-quick-linker-panel')) return;

        const issueKeyEl = document.getElementById('key-val');
        const currentIssueKey = issueKeyEl ? issueKeyEl.textContent.trim() : window.location.pathname.split('/').pop();
        if (!currentIssueKey) return;

        let isCollapsed = localStorage.getItem(COLLAPSED_KEY) === 'true';

        // Main Panel
        const panel = document.createElement('div');
        panel.id = 'jira-quick-linker-panel';
        panel.style.cssText = `
            position: fixed;
            bottom: 20px;
            right: 20px;
            z-index: 10001;
            background: white;
            border: 1px solid #DFE1E6;
            border-radius: 8px;
            box-shadow: 0 4px 12px rgba(0,0,0,0.15);
            padding: 12px;
            width: 340px;
            font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
            font-size: 13px;
            transition: width 0.15s ease, padding 0.15s ease;
        `;

        // Button when collapsed
        const miniButton = document.createElement('div');
        miniButton.style.cssText = `
            display: none;
            width: 40px;
            height: 40px;
            background: #0052CC;
            color: white;
            border-radius: 8px;
            align-items: center;
            justify-content: center;
            cursor: pointer;
            font-size: 20px;
            box-shadow: 0 4px 12px rgba(0,0,0,0.2);
            user-select: none;
            transition: background 0.2s;
        `;
        miniButton.title = 'Развернуть Quick Linker';
        miniButton.textContent = '🔗';
        miniButton.addEventListener('mouseenter', () => miniButton.style.background = '#0065FF');
        miniButton.addEventListener('mouseleave', () => miniButton.style.background = '#0052CC');

        // Container for the panel full contents
        const fullContent = document.createElement('div');

        // Header
        const header = document.createElement('div');
        header.style.cssText = `
            display: flex;
            align-items: center;
            justify-content: space-between;
            margin-bottom: 8px;
            user-select: none;
        `;

        const titleText = document.createElement('div');
        titleText.style.cssText = 'font-weight: 600; color: #172B4D; font-size: 14px; cursor: move; flex: 1;';
        titleText.textContent = '🔗 Quick Linker';

        // Minimize button
        const collapseBtn = document.createElement('button');
        collapseBtn.innerHTML = '&#8211;';
        collapseBtn.title = 'Свернуть в значок';
        collapseBtn.style.cssText = `
            background: none;
            border: none;
            color: #6B778C;
            cursor: pointer;
            font-size: 16px;
            font-weight: bold;
            padding: 0 6px;
            border-radius: 4px;
            line-height: 1;
        `;
        collapseBtn.addEventListener('mouseenter', () => {
            collapseBtn.style.background = '#EBECF0';
            collapseBtn.style.color = '#172B4D';
        });
        collapseBtn.addEventListener('mouseleave', () => {
            collapseBtn.style.background = 'none';
            collapseBtn.style.color = '#6B778C';
        });

        header.appendChild(titleText);
        header.appendChild(collapseBtn);
        fullContent.appendChild(header);

        // Switch between minimized and maximized views
        function updateViewState() {
            if (isCollapsed) {
                fullContent.style.display = 'none';
                miniButton.style.display = 'flex';
                panel.style.width = 'auto';
                panel.style.padding = '0';
                panel.style.border = 'none';
                panel.style.background = 'transparent';
                panel.style.boxShadow = 'none';
            } else {
                fullContent.style.display = 'block';
                miniButton.style.display = 'none';
                panel.style.width = '340px';
                panel.style.padding = '12px';
                panel.style.border = '1px solid #DFE1E6';
                panel.style.background = 'white';
                panel.style.boxShadow = '0 4px 12px rgba(0,0,0,0.15)';
            }
        }

        collapseBtn.addEventListener('click', () => {
            isCollapsed = true;
            localStorage.setItem(COLLAPSED_KEY, 'true');
            updateViewState();
        });

        miniButton.addEventListener('click', () => {
            isCollapsed = false;
            localStorage.setItem(COLLAPSED_KEY, 'false');
            updateViewState();
        });

        // Connection type list
        const typeSelect = document.createElement('select');
        typeSelect.style.cssText = `
            width: 100%;
            padding: 6px;
            margin-bottom: 8px;
            border: 1px solid #DFE1E6;
            border-radius: 4px;
            font-size: 12px;
            background: #F4F5F7;
            outline: none;
        `;
        typeSelect.innerHTML = '<option value="">Загрузка типов...</option>';
        fullContent.appendChild(typeSelect);

        // Enter field and button
        const inputWrapper = document.createElement('div');
        inputWrapper.style.cssText = 'display: flex; gap: 6px; align-items: center;';

        const input = document.createElement('input');
        input.type = 'text';
        input.placeholder = 'PROJECT-168515';
        input.style.cssText = 'flex: 1; padding: 6px 10px; border: 1px solid #DFE1E6; border-radius: 4px; font-size: 13px; outline: none;';

        const linkBtn = document.createElement('button');
        linkBtn.textContent = 'Link';
        linkBtn.style.cssText = 'padding: 6px 14px; background: #0052CC; color: white; border: none; border-radius: 4px; cursor: pointer; font-weight: 600; font-size: 13px;';

        inputWrapper.appendChild(input);
        inputWrapper.appendChild(linkBtn);
        fullContent.appendChild(inputWrapper);

        // Status
        const status = document.createElement('div');
        status.style.cssText = 'margin-top: 6px; font-size: 12px; color: #6B778C; min-height: 18px; word-break: break-word;';
        fullContent.appendChild(status);

        // Saved tickets container
        const historyContainer = document.createElement('div');
        historyContainer.style.cssText = `
            margin-top: 10px;
            border-top: 1px solid #EBECF0;
            padding-top: 8px;
            max-height: 180px;
            overflow-y: auto;
        `;
        fullContent.appendChild(historyContainer);

        function logStatus(message, isError = false) {
            status.textContent = message;
            status.style.color = isError ? '#FF5630' : '#00875A';
        }

        // Saved tickets render
        function renderHistory() {
            historyContainer.innerHTML = '';
            const history = getHistory();

            if (history.length === 0) {
                historyContainer.style.display = 'none';
                return;
            }

            historyContainer.style.display = 'block';

            const title = document.createElement('div');
            title.style.cssText = 'font-size: 11px; font-weight: 600; color: #6B778C; margin-bottom: 6px; text-transform: uppercase;';
            title.textContent = 'Сохраненные тикеты:';
            historyContainer.appendChild(title);

            history.forEach(item => {
                const row = document.createElement('div');
                row.style.cssText = `
                    display: flex;
                    align-items: center;
                    justify-content: space-between;
                    padding: 5px 8px;
                    border-radius: 4px;
                    margin-bottom: 4px;
                    background: #F4F5F7;
                    cursor: pointer;
                    transition: background 0.2s;
                `;
                row.addEventListener('mouseenter', () => row.style.background = '#EBECF0');
                row.addEventListener('mouseleave', () => row.style.background = '#F4F5F7');

                const textSpan = document.createElement('span');
                textSpan.style.cssText = 'flex: 1; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; margin-right: 8px; font-size: 12px; color: #172B4D;';
                textSpan.title = `${item.key}: ${item.summary}`;
                textSpan.innerHTML = `<strong>${item.key}</strong> - ${item.summary}`;
                
                textSpan.addEventListener('click', () => {
                    input.value = item.key;
                    logStatus(`Выбран ${item.key}`);
                });

                const delBtn = document.createElement('span');
                delBtn.textContent = '✕';
                delBtn.style.cssText = 'color: #DE350B; font-weight: bold; cursor: pointer; padding: 0 4px; font-size: 12px; opacity: 0.6;';
                delBtn.addEventListener('mouseenter', () => delBtn.style.opacity = '1');
                delBtn.addEventListener('mouseleave', () => delBtn.style.opacity = '0.6');
                delBtn.addEventListener('click', (e) => {
                    e.stopPropagation();
                    removeFromHistory(item.key);
                    renderHistory();
                });

                row.appendChild(textSpan);
                row.appendChild(delBtn);
                historyContainer.appendChild(row);
            });
        }

        // Panel drag-n-drop
        let isDragging = false;
        let startX, startY, startLeft, startTop;

        titleText.addEventListener('mousedown', (e) => {
            isDragging = true;
            startX = e.clientX;
            startY = e.clientY;
            startLeft = panel.offsetLeft;
            startTop = panel.offsetTop;
            panel.style.right = 'auto';
            panel.style.left = startLeft + 'px';
            panel.style.top = startTop + 'px';
            titleText.style.cursor = 'grabbing';
            e.preventDefault();
        });

        document.addEventListener('mousemove', (e) => {
            if (isDragging) {
                panel.style.left = (startLeft + (e.clientX - startX)) + 'px';
                panel.style.top = (startTop + (e.clientY - startY)) + 'px';
            }
        });

        document.addEventListener('mouseup', () => {
            isDragging = false;
            titleText.style.cursor = 'move';
        });

        // Link types loading
        try {
            const typesResponse = await fetch('/rest/api/2/issueLinkType');
            if (typesResponse.ok) {
                const data = await typesResponse.json();
                typeSelect.innerHTML = '';
                
                data.issueLinkTypes.forEach(linkType => {
                    const optionInward = document.createElement('option');
                    optionInward.value = JSON.stringify({ name: linkType.name, direction: 'inward' });
                    optionInward.textContent = `${linkType.inward} (${linkType.name})`;
                    typeSelect.appendChild(optionInward);

                    if (linkType.inward !== linkType.outward) {
                        const optionOutward = document.createElement('option');
                        optionOutward.value = JSON.stringify({ name: linkType.name, direction: 'outward' });
                        optionOutward.textContent = `${linkType.outward} (${linkType.name})`;
                        typeSelect.appendChild(optionOutward);
                    }
                });

                for (let i = 0; i < typeSelect.options.length; i++) {
                    if (typeSelect.options[i].textContent.toLowerCase().includes('is required for')) {
                        typeSelect.selectedIndex = i;
                        break;
                    }
                }
            } else {
                typeSelect.innerHTML = '<option value="">Ошибка загрузки типов</option>';
            }
        } catch (e) {
            typeSelect.innerHTML = '<option value="">Ошибка API типов</option>';
        }

        // Get summary from the ticket
        async function fetchIssueSummary(key) {
            try {
                const res = await fetch(`/rest/api/2/issue/${key}?fields=summary`);
                if (res.ok) {
                    const data = await res.json();
                    return data.fields ? data.fields.summary : 'Без названия';
                }
            } catch (e) {
                console.error(e);
            }
            return 'Без названия';
        }

        // Link
        async function performApiLink(targetKey) {
            targetKey = targetKey.toUpperCase();

            if (!targetKey || !targetKey.match(/^[A-Z0-9]+-\d+$/i)) {
                logStatus('❌ Неверный формат ключа (напр. MGS-123456)', true);
                return;
            }

            if (!typeSelect.value) {
                logStatus('❌ Не выбран тип связи', true);
                return;
            }

            const selectedType = JSON.parse(typeSelect.value);
            logStatus('⏳ Создание связи...');
            linkBtn.disabled = true;

            const payload = { type: { name: selectedType.name } };
            if (selectedType.direction === 'inward') {
                payload.inwardIssue = { key: targetKey };
                payload.outwardIssue = { key: currentIssueKey };
            } else {
                payload.inwardIssue = { key: currentIssueKey };
                payload.outwardIssue = { key: targetKey };
            }

            try {
                const response = await fetch('/rest/api/2/issueLink', {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'X-Atlassian-Token': 'no-check'
                    },
                    body: JSON.stringify(payload)
                });

                if (response.ok || response.status === 201) {
                    logStatus(`✅ Связано! Получаем название...`);
                    
                    const summary = await fetchIssueSummary(targetKey);
                    saveToHistory(targetKey, summary);
                    renderHistory();

                    logStatus(`✅ Связано с ${targetKey}`);
                    input.value = '';
                    setTimeout(() => location.reload(), 800);
                } else {
                    const errorData = await response.json().catch(() => ({}));
                    const errorMsg = errorData.errorMessages ? errorData.errorMessages.join(', ') : `Ошибка ${response.status}`;
                    logStatus(`❌ ${errorMsg}`, true);
                }
            } catch (err) {
                logStatus(`❌ Ошибка сети: ${err.message}`, true);
            } finally {
                linkBtn.disabled = false;
            }
        }

        linkBtn.addEventListener('click', () => performApiLink(input.value.trim()));
        input.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') {
                e.preventDefault();
                performApiLink(input.value.trim());
            }
        });

        panel.appendChild(miniButton);
        panel.appendChild(fullContent);
        document.body.appendChild(panel);

        renderHistory();
        updateViewState();
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', () => setTimeout(createLinkPanel, 500));
    } else {
        setTimeout(createLinkPanel, 500);
    }
})();
