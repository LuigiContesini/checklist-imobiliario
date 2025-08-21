document.addEventListener('DOMContentLoaded', () => {
    // SELETORES DE ELEMENTOS
    const app = document.getElementById('app');
    const propertyListScreen = document.getElementById('property-list-screen');
    const checklistScreen = document.getElementById('checklist-screen');
    const addPropertyBtn = document.getElementById('add-property-btn');
    const propertiesListUl = document.getElementById('properties-list');
    const searchPropertyInput = document.getElementById('search-property-input');
    const exportDataBtn = document.getElementById('export-data-btn');
    const importDataBtn = document.getElementById('import-data-btn');
    const importFileInput = document.getElementById('import-file-input');
    const checklistTitle = document.getElementById('checklist-title');
    const checklistTimeRemaining = document.getElementById('checklist-time-remaining');
    const backToPropertiesBtn = document.getElementById('back-to-properties-btn');
    const addTaskBtn = document.getElementById('add-task-btn');
    const newTaskNameInput = document.getElementById('new-task-name');
    const checklistTableBody = document.getElementById('checklist-table-body');
    const checklistTableHeader = document.querySelector('#checklist-table thead');
    const printChecklistBtn = document.getElementById('print-checklist-btn');
    const modalOverlay = document.getElementById('custom-modal-overlay');
    const modalTitle = document.getElementById('modal-title');
    const modalContent = document.getElementById('modal-content');
    const modalCancelBtn = document.getElementById('modal-cancel-btn');
    const modalConfirmBtn = document.getElementById('modal-confirm-btn');
    const printContainer = document.getElementById('print-container');

    // ESTADO DA APLICAÇÃO
    let state = { properties: [], currentPropertyId: null };
    let sortableInstance = null;
    const WEEKS_COUNT = 25;
    const DEFAULT_TASKS = [
        'Primeira Visita', 'Execução do ACM', 'Apresentação do ACM', 'Assinatura contrato gestão', 'Ficha Técnica', 'Fotos', 'Vídeos', 'Placa', 'Edição fotos com arte', 'Edição de vídeo', 'Elaboração da descrição do imóvel', 'Portal RE/MAX', 'Portal OLX – (Zap – Viva Real – OLX)', 'Portal Imóvelweb', 'Portal Chaves na Mão', 'Portal Mercado Livre', 'Youtube', 'Instagram', 'Patrocinar Instagram', 'Facebook', 'Patrocinar Facebook', 'Tik-Tok', 'Ofertar a potenciais clientes', 'E-mail à imobiliárias parceiras', 'E-mail à corretores RE/MAX parceiros', 'Open House'
    ];

    function saveState() { localStorage.setItem('realEstateChecklistState', JSON.stringify(state)); }
    function loadState() {
        const savedState = localStorage.getItem('realEstateChecklistState');
        if (savedState) { state = JSON.parse(savedState); }
    }

    function calculateProgress(property) {
        if (!property.tasks || property.tasks.length === 0) return 0;
        const totalTasks = property.tasks.length;
        const completedTasks = property.tasks.filter(task => task.weeks.includes(true)).length;
        return Math.round((completedTasks / totalTasks) * 100);
    }

    function calculateTimeRemaining(endDateStr) {
        if (!endDateStr) return { text: 'Sem data final', className: '' };
        const today = new Date(); today.setHours(0, 0, 0, 0);
        const endDate = new Date(endDateStr + 'T00:00:00');
        const diffTime = endDate - today;
        const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
        if (diffDays < 0) return { text: `Encerrado há ${Math.abs(diffDays)} dia(s)`, className: 'status-expired' };
        if (diffDays === 0) return { text: 'Encerra hoje', className: 'status-expired' };
        return { text: `Faltam ${diffDays} dia(s)`, className: 'status-ok' };
    }

    function renderPropertyList() {
        propertiesListUl.innerHTML = '';
        if (state.properties.length === 0) {
            propertiesListUl.innerHTML = '<p style="text-align: center; color: var(--text-secondary);">Nenhum imóvel adicionado ainda.</p>';
            return;
        }
        state.properties.forEach(prop => {
            const percentage = calculateProgress(prop);
            const timeRemaining = calculateTimeRemaining(prop.endDate);
            const li = document.createElement('li');
            li.innerHTML = `
                <div class="property-details"><span class="property-name" data-id="${prop.id}">${prop.name}</span></div>
                <div class="property-status">
                    <span class="time-remaining ${timeRemaining.className}">${timeRemaining.text}</span>
                    <div class="progress-info">
                        <div class="progress-bar-container"><div class="progress-bar" style="width: ${percentage}%;"></div></div>
                        <span class="progress-text">${percentage}% concluído</span>
                    </div>
                    <div class="property-actions">
                        <button class="edit-btn" data-id="${prop.id}" title="Editar imóvel">✏️</button>
                        <button class="delete-btn" data-id="${prop.id}" title="Excluir imóvel">🗑️</button>
                    </div>
                </div>`;
            propertiesListUl.appendChild(li);
        });
        filterProperties();
    }

    function renderChecklist() {
        const property = state.properties.find(p => p.id === state.currentPropertyId);
        if (!property) return;
        checklistTitle.textContent = `Checklist para: ${property.name}`;
        if (checklistTableHeader.innerHTML === '') {
            let headerHTML = '<tr><th>Tarefa</th>';
            for (let i = 1; i <= WEEKS_COUNT; i++) { headerHTML += `<th>${i}ª sem</th>`; }
            headerHTML += '</tr>';
            checklistTableHeader.innerHTML = headerHTML;
        }
        checklistTableBody.innerHTML = '';
        property.tasks.forEach(task => {
            const tr = document.createElement('tr');
            tr.dataset.taskId = task.id;
            let cellsHTML = `<td class="task-name-cell"><span>${task.name}</span><div class="task-actions"><button class="edit-btn" data-task-id="${task.id}">✏️</button><button class="delete-btn" data-task-id="${task.id}">🗑️</button></div></td>`;
            for (let i = 0; i < WEEKS_COUNT; i++) { cellsHTML += `<td class="week-cell ${task.weeks[i] ? 'checked' : ''}" data-task-id="${task.id}" data-week-index="${i}"></td>`; }
            tr.innerHTML = cellsHTML;
            checklistTableBody.appendChild(tr);
        });
    }
    
    let modalConfirmCallback = null, modalCancelCallback = null;
    function showModal({ title, content, onConfirm, onCancel, isAlert = false }) {
        modalTitle.textContent = title;
        modalContent.innerHTML = content;
        modalConfirmCallback = onConfirm || null;
        modalCancelCallback = onCancel || null;
        modalOverlay.classList.toggle('is-alert', isAlert);
        modalConfirmBtn.textContent = isAlert ? 'OK' : 'Confirmar';
        modalOverlay.classList.remove('hidden');
    }
    function hideModal() { modalOverlay.classList.add('hidden'); modalConfirmCallback = null; modalCancelCallback = null; }

    function showScreen(screenId) { document.querySelectorAll('.screen').forEach(s => s.classList.remove('active')); document.getElementById(screenId).classList.add('active'); }
    
    function navigateToChecklist(propertyId) {
        state.currentPropertyId = propertyId;
        const property = state.properties.find(p => p.id === propertyId);
        if (!property) return;
        const timeRemaining = calculateTimeRemaining(property.endDate);
        checklistTimeRemaining.textContent = timeRemaining.text;
        checklistTimeRemaining.className = `time-remaining ${timeRemaining.className}`;
        renderChecklist();
        showScreen('checklist-screen');
        if (sortableInstance) sortableInstance.destroy();
        sortableInstance = new Sortable(checklistTableBody, { animation: 150, ghostClass: 'sortable-ghost', chosenClass: 'sortable-chosen', onEnd: (evt) => {
            const movedTask = property.tasks.splice(evt.oldIndex, 1)[0];
            property.tasks.splice(evt.newIndex, 0, movedTask);
            saveState();
        }});
    }

    function navigateToPropertyList() {
        state.currentPropertyId = null;
        if (sortableInstance) { sortableInstance.destroy(); sortableInstance = null; }
        renderPropertyList();
        showScreen('property-list-screen');
    }

    function filterProperties() {
        const searchTerm = searchPropertyInput.value.toLowerCase();
        propertiesListUl.querySelectorAll('li').forEach(item => {
            const propertyName = item.querySelector('.property-name').textContent.toLowerCase();
            item.style.display = propertyName.includes(searchTerm) ? 'flex' : 'none';
        });
    }

    addPropertyBtn.addEventListener('click', () => {
        showModal({
            title: 'Adicionar Novo Imóvel',
            content: `
                <div><label for="modal-property-name">Nome do Imóvel</label><input type="text" id="modal-property-name" placeholder="Ex: Apto 101 - Centro"></div>
                <div><label for="modal-start-date">Data de Assinatura</label><input type="date" id="modal-start-date"></div>
                <div><label for="modal-end-date">Data de Fim do Contrato</label><input type="date" id="modal-end-date"></div>`,
            onConfirm: () => {
                const name = document.getElementById('modal-property-name').value.trim();
                const startDate = document.getElementById('modal-start-date').value;
                const endDate = document.getElementById('modal-end-date').value;
                if (name) {
                    const newTasks = DEFAULT_TASKS.map((taskName, index) => ({ id: Date.now() + index, name: taskName, weeks: Array(WEEKS_COUNT).fill(false) }));
                    state.properties.push({ id: Date.now(), name, startDate, endDate, tasks: newTasks });
                    saveState();
                    renderPropertyList();
                }
            }
        });
    });
    
    propertiesListUl.addEventListener('click', (e) => {
        const target = e.target;
        const propertyNameEl = target.closest('.property-name');
        if (propertyNameEl) { navigateToChecklist(parseInt(propertyNameEl.dataset.id)); return; }
        const actionButton = target.closest('.edit-btn, .delete-btn');
        if (actionButton) {
            const propertyId = parseInt(actionButton.dataset.id);
            const property = state.properties.find(p => p.id === propertyId);
            if (!property) return;
            if (actionButton.classList.contains('edit-btn')) {
                showModal({
                    title: 'Editar Imóvel',
                    content: `
                        <div><label for="modal-property-name">Nome do Imóvel</label><input type="text" id="modal-property-name" value="${property.name || ''}"></div>
                        <div><label for="modal-start-date">Data de Assinatura</label><input type="date" id="modal-start-date" value="${property.startDate || ''}"></div>
                        <div><label for="modal-end-date">Data de Fim do Contrato</label><input type="date" id="modal-end-date" value="${property.endDate || ''}"></div>`,
                    onConfirm: () => {
                        const newName = document.getElementById('modal-property-name').value.trim();
                        if (newName) {
                            property.name = newName;
                            property.startDate = document.getElementById('modal-start-date').value;
                            property.endDate = document.getElementById('modal-end-date').value;
                            saveState();
                            renderPropertyList();
                        }
                    }
                });
            } else if (actionButton.classList.contains('delete-btn')) {
                showModal({
                    title: 'Confirmar Exclusão', content: `<p>Tem certeza que deseja excluir o imóvel "${property.name}"?</p>`,
                    onConfirm: () => {
                        state.properties = state.properties.filter(p => p.id !== propertyId);
                        saveState();
                        renderPropertyList();
                    }
                });
            }
        }
    });

    backToPropertiesBtn.addEventListener('click', navigateToPropertyList);
    printChecklistBtn.addEventListener('click', () => {
        const property = state.properties.find(p => p.id === state.currentPropertyId);
        if (!property) return;
        let tableHeadHTML = `<tr><th>Tarefa</th>`;
        for (let i = 1; i <= WEEKS_COUNT; i++) { tableHeadHTML += `<th>${i}ª</th>`; }
        tableHeadHTML += '</tr>';
        let tableBodyHTML = property.tasks.map(task => { let rowHTML = `<tr><td class="task-name-print">${task.name}</td>`; task.weeks.forEach(week => { rowHTML += `<td class="week-cell-print ${week ? 'checked' : ''}"></td>`; }); return rowHTML + '</tr>'; }).join('');
        const printHTML = `<div class="print-content-wrapper"><div class="print-header"><img src="images/logo.png" alt="Logo"><h1>Checklist para: ${property.name}</h1><p>Gerado em: ${new Date().toLocaleString('pt-BR')}</p></div><table class="print-table"><thead>${tableHeadHTML}</thead><tbody>${tableBodyHTML}</tbody></table></div>`;
        printContainer.innerHTML = printHTML; window.print();
    });
    window.addEventListener('afterprint', () => { printContainer.innerHTML = ''; });
    addTaskBtn.addEventListener('click', () => {
        const name = newTaskNameInput.value.trim();
        if (name) {
            const property = state.properties.find(p => p.id === state.currentPropertyId);
            property.tasks.push({ id: Date.now(), name: name, weeks: Array(WEEKS_COUNT).fill(false) });
            saveState(); renderChecklist();
            newTaskNameInput.value = '';
        }
    });
    
    checklistTableBody.addEventListener('click', (e) => {
        const target = e.target;
        const property = state.properties.find(p => p.id === state.currentPropertyId);
        if (!property) return;
        if (target.classList.contains('week-cell')) {
            const taskId = parseInt(target.dataset.taskId), weekIndex = parseInt(target.dataset.weekIndex), task = property.tasks.find(t => t.id === taskId);
            if (task) { task.weeks[weekIndex] = !task.weeks[weekIndex]; target.classList.toggle('checked'); saveState(); renderPropertyList(); }
            return;
        }
        const actionButton = target.closest('.edit-btn, .delete-btn');
        if (actionButton) {
            const taskId = parseInt(actionButton.dataset.taskId);
            const task = property.tasks.find(t => t.id === taskId);
            if (!task) return;
            if (actionButton.classList.contains('edit-btn')) {
                showModal({ title: 'Editar Tarefa', message: `Digite o novo nome para a tarefa:`, type: 'prompt', initialValue: task.name, onConfirm: (newName) => { if (newName && newName.trim() !== '') { task.name = newName.trim(); saveState(); renderChecklist(); } } });
            } else if (actionButton.classList.contains('delete-btn')) {
                showModal({ title: 'Confirmar Exclusão', message: `Tem certeza que deseja excluir a tarefa "${task.name}"?`, onConfirm: () => { property.tasks = property.tasks.filter(t => t.id !== taskId); saveState(); renderChecklist(); renderPropertyList(); } });
            }
        }
    });

    searchPropertyInput.addEventListener('input', filterProperties);
    exportDataBtn.addEventListener('click', () => {
        try {
            if (state.properties.length === 0) { showModal({ title: 'Aviso', content: '<p>Não há dados para exportar.</p>', isAlert: true }); return; }
            const dataStr = JSON.stringify(state, null, 2);
            const dataBlob = new Blob([dataStr], { type: 'application/json' });
            const url = URL.createObjectURL(dataBlob);
            const link = document.createElement('a');
            link.href = url;
            link.download = `backup_checklist_imoveis_${new Date().toISOString().slice(0, 10)}.json`;
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            URL.revokeObjectURL(url);
            showModal({ title: 'Exportação Concluída', content: '<p>Seu backup completo foi gerado. Verifique sua pasta de downloads.</p>', isAlert: true });
        } catch (error) {
            console.error('Erro ao exportar:', error);
            showModal({ title: 'Erro', content: '<p>Ocorreu um erro inesperado ao tentar gerar o backup.</p>', isAlert: true });
        }
    });

    importDataBtn.addEventListener('click', () => importFileInput.click());
    importFileInput.addEventListener('change', (e) => {
        const file = e.target.files[0];
        if (!file) { e.target.value = ''; return; }
        showModal({
            title: 'Importar Backup', content: '<p>ATENÇÃO: Isso irá substituir todos os dados atuais. Deseja continuar?</p>',
            onConfirm: () => {
                const reader = new FileReader();
                reader.onload = (event) => {
                    try { const importedState = JSON.parse(event.target.result); if (importedState && Array.isArray(importedState.properties)) { state = importedState; saveState(); navigateToPropertyList(); showModal({title: 'Sucesso', content: '<p>Seus dados foram importados com sucesso!</p>', isAlert: true}); } else { throw new Error('Arquivo inválido.'); } }
                    catch (error) { showModal({ title: 'Erro', content: '<p>Erro ao importar o arquivo. Verifique se ele é um backup válido.</p>', isAlert: true }); }
                };
                reader.readAsText(file);
            }, onCancel: () => { e.target.value = ''; }
        });
    });
    
    modalConfirmBtn.addEventListener('click', () => { if (modalConfirmCallback) modalConfirmCallback(); hideModal(); });
    modalCancelBtn.addEventListener('click', () => { if (modalCancelCallback) modalCancelCallback(); hideModal(); });

    function init() { loadState(); navigateToPropertyList(); }
    init();
});