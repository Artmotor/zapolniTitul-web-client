class FormFillerService {
    constructor() {
        this.initializeElements();
        this.initEventListeners();
        this.updatePrefixFieldState();
    }

    initializeElements() {
        this.processBtn = document.getElementById('processBtn');
        this.excelFileInput = document.getElementById('excelFile');
        this.userIdInput = document.getElementById('userId');
        this.fieldPrefixInput = document.getElementById('fieldPrefix');
        this.fieldPrefixGroup = document.getElementById('fieldPrefixGroup');
        this.prefixModeSelect = document.getElementById('prefixMode');
        this.debugModeInput = document.getElementById('debugMode');
        this.progressContainer = document.getElementById('progressContainer');
        this.progressBar = document.getElementById('progressBar');
        this.progressStatus = document.getElementById('progressStatus');
        this.progressPercent = document.getElementById('progressPercent');
        this.statusDiv = document.getElementById('status');
        this.statusMessage = document.getElementById('statusMessage');
        this.debugInfo = document.getElementById('debugInfo');
        this.debugContent = document.getElementById('debugContent');
        this.dataTableContainer = document.getElementById('dataTableContainer');
        this.tableHeader = document.getElementById('tableHeader');
        this.tableBody = document.getElementById('tableBody');
        this.toggleAllColumnsBtn = document.getElementById('toggleAllColumns');
        this.expandAllColumnsBtn = document.getElementById('expandAllColumns');
        this.processAllRowsBtn = document.getElementById('processAllRows');
        this.downloadAllBtn = document.getElementById('downloadAllBtn');

        this.processedDocuments = {};
        this.tableData = [];
        this.columnVisibility = {};
        this.templates = [];
        this.allDocuments = {};
    }

    initEventListeners() {
        this.processBtn.addEventListener('click', () => this.loadAndDisplayData());
        this.toggleAllColumnsBtn.addEventListener('click', () => this.toggleAllColumns(false));
        this.expandAllColumnsBtn.addEventListener('click', () => this.toggleAllColumns(true));
        this.processAllRowsBtn.addEventListener('click', () => this.processAllTemplates());
        this.downloadAllBtn.addEventListener('click', () => this.downloadAllDocuments());
        
        this.prefixModeSelect.addEventListener('change', () => this.updatePrefixFieldState());
    }

    updatePrefixFieldState() {
        const mode = this.prefixModeSelect.value;
        this.fieldPrefixGroup.style.display = mode === 'custom' ? 'block' : 'none';
        
        if (mode === 'none') {
            this.fieldPrefixInput.value = '';
        } else if (mode === 'auto') {
            this.fieldPrefixInput.value = 'http://schemas.titul24.ru/simplex/';
        }
    }

    getFieldPrefix() {
        const mode = this.prefixModeSelect.value;
        
        switch (mode) {
            case 'custom':
                return this.fieldPrefixInput.value.trim();
            case 'none':
                return '';
            case 'auto':
            default:
                return 'http://schemas.titul24.ru/simplex/';
        }
    }

    updateTemplates() {
        this.templates = [];
        const templateItems = document.querySelectorAll('.template-item');
        templateItems.forEach(item => {
            const templateName = item.querySelector('.template-label').value.trim();
            if (templateName) {
                this.templates.push(templateName);
            }
        });
    }

    async loadAndDisplayData() {
        const file = this.excelFileInput.files[0];

        if (!file) {
            this.showStatus('Пожалуйста, выберите Excel файл', 'error');
            return;
        }

        this.updateTemplates();

        if (this.templates.length === 0) {
            this.showStatus('Пожалуйста, добавьте хотя бы один шаблон', 'error');
            return;
        }

        try {
            this.showProgress(true, 'Чтение Excel файла...');
            this.showStatus('Чтение Excel файла...', 'info');

            const data = await this.readExcelFile(file);
            const rows = this.parseExcelData(data);

            if (rows.length === 0) {
                this.showStatus('Не найдено данных для обработки', 'error');
                return;
            }

            this.showStatus(`Найдено ${rows.length} строк данных. Таблица подготовлена.`, 'success');
            
            this.tableData = rows;
            this.displayDataTable(rows);
            
            this.processedDocuments = {};
            this.allDocuments = {};
            for (let i = 0; i < rows.length; i++) {
                this.processedDocuments[i] = {};
            }

            this.downloadAllBtn.style.display = 'none';

        } catch (error) {
            console.error('Ошибка обработки:', error);
            this.showStatus(`Ошибка: ${error.message}`, 'error');
        } finally {
            this.showProgress(false);
        }
    }

    displayDataTable(rows) {
        if (rows.length === 0) return;

        const headers = Object.keys(rows[0]);
        headers.forEach(header => {
            this.columnVisibility[header] = true;
        });

        // Заголовок таблицы
        this.tableHeader.innerHTML = '';
        const headerRow = document.createElement('tr');
        
        // Столбцы статуса и действий
        const statusHeader = document.createElement('th');
        statusHeader.textContent = 'Статус';
        statusHeader.className = 'text-center';
        statusHeader.style.width = '120px';
        statusHeader.style.position = 'sticky';
        statusHeader.style.top = '0';
        statusHeader.style.backgroundColor = '#212529';
        statusHeader.style.zIndex = '10';
        headerRow.appendChild(statusHeader);

        const actionHeader = document.createElement('th');
        actionHeader.textContent = 'Действия';
        actionHeader.className = 'text-center';
        actionHeader.style.width = '300px';
        actionHeader.style.position = 'sticky';
        actionHeader.style.top = '0';
        actionHeader.style.backgroundColor = '#212529';
        actionHeader.style.zIndex = '10';
        headerRow.appendChild(actionHeader);

        // Данные столбцов
        headers.forEach(header => {
            const th = document.createElement('th');
            th.textContent = header;
            th.dataset.column = header;
            th.style.position = 'sticky';
            th.style.top = '0';
            th.style.backgroundColor = '#212529';
            th.style.zIndex = '10';
            
            const toggleBtn = document.createElement('span');
            toggleBtn.className = 'column-toggle ms-2';
            toggleBtn.innerHTML = '<i class="bi bi-eye-slash"></i>';
            toggleBtn.title = 'Скрыть столбец';
            toggleBtn.onclick = (e) => {
                e.stopPropagation();
                this.toggleColumn(header);
            };
            
            th.appendChild(toggleBtn);
            headerRow.appendChild(th);
        });

        this.tableHeader.appendChild(headerRow);

        // Тело таблицы
        this.tableBody.innerHTML = '';
        rows.forEach((row, rowIndex) => {
            const tr = document.createElement('tr');
            tr.dataset.rowIndex = rowIndex;
            
            // Статус
            const statusCell = document.createElement('td');
            statusCell.className = 'text-center align-middle';
            statusCell.style.position = 'sticky';
            statusCell.style.left = '0';
            statusCell.style.backgroundColor = '#f8f9fa';
            statusCell.style.zIndex = '5';
            statusCell.innerHTML = '<span class="badge bg-secondary status-badge">Не обработано</span>';
            tr.appendChild(statusCell);

            // Действия
            const actionCell = document.createElement('td');
            actionCell.className = 'action-buttons';
            actionCell.style.position = 'sticky';
            actionCell.style.left = '120px';
            actionCell.style.backgroundColor = '#f8f9fa';
            actionCell.style.zIndex = '5';
            
            this.templates.forEach(template => {
                const processBtn = document.createElement('button');
                processBtn.className = 'btn btn-sm btn-outline-primary me-1 mb-1';
                processBtn.innerHTML = `<i class="bi bi-play-circle me-1"></i>${template}`;
                processBtn.dataset.template = template;
                processBtn.onclick = () => {
                    this.processSingleTemplate(rowIndex, template);
                };
                
                actionCell.appendChild(processBtn);
            });
            
            tr.appendChild(actionCell);

            // Данные
            headers.forEach(header => {
                const td = document.createElement('td');
                td.textContent = row[header] || '';
                td.dataset.column = header;
                tr.appendChild(td);
            });

            this.tableBody.appendChild(tr);
        });

        this.dataTableContainer.style.display = 'block';
        
        // Добавляем CSS для фиксации шапки
        this.addTableStyles();
    }

    addTableStyles() {
        // Убедимся, что стили для фиксированной шапки добавлены
        const styleId = 'fixed-header-styles';
        if (!document.getElementById(styleId)) {
            const style = document.createElement('style');
            style.id = styleId;
            style.textContent = `
                .table-responsive {
                    max-height: 70vh;
                    overflow: auto;
                }
                #tableHeader th {
                    position: sticky;
                    top: 0;
                    background: #212529;
                    color: white;
                    z-index: 10;
                }
                #tableBody td:first-child,
                #tableBody td:nth-child(2) {
                    position: sticky;
                    left: 0;
                    background: #f8f9fa;
                    z-index: 5;
                }
                #tableBody td:nth-child(2) {
                    left: 120px;
                }
            `;
            document.head.appendChild(style);
        }
    }

    async processAllTemplates() {
        const userId = this.userIdInput.value.trim();
        const fieldPrefix = this.getFieldPrefix();
        const debugMode = this.debugModeInput.checked;

        if (!userId) {
            this.showStatus('Пожалуйста, укажите ID пользователя', 'error');
            return;
        }

        if (this.tableData.length === 0) {
            this.showStatus('Нет данных для обработки', 'error');
            return;
        }

        try {
            this.showProgress(true, 'Обработка всех шаблонов...');
            const totalOperations = this.tableData.length * this.templates.length;
            let completed = 0;

            for (let rowIndex = 0; rowIndex < this.tableData.length; rowIndex++) {
                for (const template of this.templates) {
                    const progress = Math.round((completed / totalOperations) * 100);
                    this.updateProgress(progress, `Строка ${rowIndex + 1}, шаблон "${template}"`);

                    await this.processSingleTemplate(rowIndex, template, userId, fieldPrefix, debugMode);
                    
                    completed++;
                    await new Promise(resolve => setTimeout(resolve, 100));
                }
            }

            this.showStatus('Все шаблоны успешно обработаны', 'success');
            this.downloadAllBtn.style.display = 'inline-block';

        } catch (error) {
            console.error('Ошибка обработки:', error);
            this.showStatus(`Ошибка: ${error.message}`, 'error');
        } finally {
            this.showProgress(false);
        }
    }

    async processSingleTemplate(rowIndex, template, userId = null, fieldPrefix = null, debugMode = null) {
        if (userId === null) userId = this.userIdInput.value.trim();
        if (fieldPrefix === null) fieldPrefix = this.getFieldPrefix();
        if (debugMode === null) debugMode = this.debugModeInput.checked;

        if (!userId) {
            this.showStatus('Пожалуйста, укажите ID пользователя', 'error');
            return;
        }

        const rowData = {...this.tableData[rowIndex]};
        
        try {
            this.updateRowStatus(rowIndex, `Обработка: ${template}`, 'warning');

            const result = await this.fillFormWithFetch(
                rowData, 
                userId, 
                template, 
                fieldPrefix, 
                rowIndex,
                debugMode
            );

            if (!this.processedDocuments[rowIndex]) {
                this.processedDocuments[rowIndex] = {};
            }
            this.processedDocuments[rowIndex][template] = result;
            
            if (result.success) {
                if (!this.allDocuments[template]) {
                    this.allDocuments[template] = {};
                }
                this.allDocuments[template][rowIndex] = result;
                
                this.updateRowStatus(rowIndex, 'Готово', 'success');
                this.addDownloadButton(rowIndex, template);
            } else {
                this.updateRowStatus(rowIndex, `Ошибка: ${template}`, 'danger');
            }

            if (Object.keys(this.allDocuments).length > 0) {
                this.downloadAllBtn.style.display = 'inline-block';
            }

            return result;

        } catch (error) {
            console.error(`Ошибка обработки:`, error);
            const errorResult = { 
                success: false, 
                error: error.message, 
                index: rowIndex,
                template: template
            };
            
            if (!this.processedDocuments[rowIndex]) {
                this.processedDocuments[rowIndex] = {};
            }
            this.processedDocuments[rowIndex][template] = errorResult;
            
            this.updateRowStatus(rowIndex, `Ошибка: ${template}`, 'danger');
            return errorResult;
        }
    }

    async downloadAllDocuments() {
        if (Object.keys(this.allDocuments).length === 0) {
            this.showStatus('Нет документов для скачивания', 'warning');
            return;
        }

        try {
            this.showStatus('Создание архива...', 'info');
            
            const zip = new JSZip();
            
            for (const [templateName, documents] of Object.entries(this.allDocuments)) {
                const templateFolder = zip.folder(templateName);
                
                for (const [rowIndex, document] of Object.entries(documents)) {
                    if (document.success) {
                        const fileName = `Документ_${parseInt(rowIndex) + 1}.docx`;
                        templateFolder.file(fileName, document.blob);
                    }
                }
            }
            
            const content = await zip.generateAsync({type: "blob"});
            
            const downloadUrl = URL.createObjectURL(content);
            const a = document.createElement('a');
            a.href = downloadUrl;
            a.download = 'документы.zip';
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            URL.revokeObjectURL(downloadUrl);
            
            this.showStatus('Архив успешно создан и скачан', 'success');
            
        } catch (error) {
            console.error('Ошибка при создании архива:', error);
            this.showStatus('Ошибка при создании архива', 'error');
        }
    }

    updateRowStatus(rowIndex, status, type = 'secondary') {
        const row = this.tableBody.querySelector(`tr[data-row-index="${rowIndex}"]`);
        if (row) {
            const statusCell = row.querySelector('.status-badge');
            if (statusCell) {
                statusCell.className = `badge bg-${type} status-badge`;
                statusCell.textContent = status;
            }
        }
    }

    addDownloadButton(rowIndex, template) {
        const row = this.tableBody.querySelector(`tr[data-row-index="${rowIndex}"]`);
        if (row) {
            const actionCell = row.querySelector('.action-buttons');
            if (actionCell) {
                const oldBtn = actionCell.querySelector(`.download-btn[data-template="${template}"]`);
                if (oldBtn) oldBtn.remove();
                
                const downloadBtn = document.createElement('button');
                downloadBtn.className = 'btn btn-sm btn-success download-btn me-1 mb-1';
                downloadBtn.innerHTML = `<i class="bi bi-download me-1"></i>${template}`;
                downloadBtn.dataset.template = template;
                downloadBtn.onclick = () => {
                    const document = this.processedDocuments[rowIndex][template];
                    this.downloadSingleDocument(document);
                };
                
                actionCell.appendChild(downloadBtn);
            }
        }
    }

    downloadSingleDocument(document) {
        if (document && document.success && document.blob) {
            const url = URL.createObjectURL(document.blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = document.fileName;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            URL.revokeObjectURL(url);
        } else if (document && !document.success) {
            this.showStatus(`Ошибка при создании документа: ${document.error}`, 'error');
        }
    }

    toggleColumn(columnName) {
        this.columnVisibility[columnName] = !this.columnVisibility[columnName];
        
        const cells = document.querySelectorAll(`[data-column="${columnName}"]`);
        const toggleBtn = document.querySelector(`th[data-column="${columnName}"] .column-toggle i`);
        
        if (this.columnVisibility[columnName]) {
            cells.forEach(cell => cell.style.display = '');
            if (toggleBtn) {
                toggleBtn.className = 'bi bi-eye-slash';
                toggleBtn.parentNode.title = 'Скрыть столбец';
            }
        } else {
            cells.forEach(cell => cell.style.display = 'none');
            if (toggleBtn) {
                toggleBtn.className = 'bi bi-eye';
                toggleBtn.parentNode.title = 'Показать столбец';
            }
        }
    }

    toggleAllColumns(show) {
        Object.keys(this.columnVisibility).forEach(column => {
            this.columnVisibility[column] = show;
            
            const cells = document.querySelectorAll(`[data-column="${column}"]`);
            const toggleBtn = document.querySelector(`th[data-column="${column}"] .column-toggle i`);
            
            if (show) {
                cells.forEach(cell => cell.style.display = '');
                if (toggleBtn) {
                    toggleBtn.className = 'bi bi-eye-slash';
                    toggleBtn.parentNode.title = 'Скрыть столбец';
                }
            } else {
                cells.forEach(cell => cell.style.display = 'none');
                if (toggleBtn) {
                    toggleBtn.className = 'bi bi-eye';
                    toggleBtn.parentNode.title = 'Показать столбец';
                }
            }
        });
    }

    async readExcelFile(file) {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            
            reader.onload = (e) => {
                try {
                    const data = new Uint8Array(e.target.result);
                    const workbook = XLSX.read(data, { type: 'array' });
                    const firstSheet = workbook.Sheets[workbook.SheetNames[0]];
                    const jsonData = XLSX.utils.sheet_to_json(firstSheet, { header: 1 });
                    resolve(jsonData);
                } catch (error) {
                    reject(error);
                }
            };
            
            reader.onerror = () => reject(new Error('Ошибка чтения файла'));
            reader.readAsArrayBuffer(file);
        });
    }

    parseExcelData(data) {
        if (data.length < 2) return [];

        const headers = data[0];
        const rows = [];

        const formatDate = (value) => {
            if (!value) return '';
            
            if (typeof value === 'string' && value.match(/^\d{2}\.\d{2}\.\d{4}$/)) {
                return value;
            }
            
            let date;
            if (value instanceof Date) {
                date = value;
            } else if (typeof value === 'string') {
                if (value.includes('-')) {
                    const parts = value.split('-');
                    if (parts.length >= 3) {
                        date = new Date(parts[0], parts[1] - 1, parts[2].substring(0, 2));
                    }
                } else if (value.includes('/')) {
                    const parts = value.split('/');
                    if (parts.length >= 3) {
                        if (parts[0] > 12) {
                            date = new Date(parts[2], parts[1] - 1, parts[0]);
                        } else {
                            date = new Date(parts[2], parts[0] - 1, parts[1]);
                        }
                    }
                } else {
                    date = new Date(value);
                }
            } else if (typeof value === 'number') {
                date = new Date((value - 25569) * 86400 * 1000);
            }
            
            if (date && !isNaN(date.getTime())) {
                const day = date.getDate().toString().padStart(2, '0');
                const month = (date.getMonth() + 1).toString().padStart(2, '0');
                const year = date.getFullYear();
                return `${day}.${month}.${year}`;
            }
            
            return value;
        };

        const isEmptyRow = (rowData) => {
            if (!rowData || rowData.length === 0) return true;
            
            const hasContent = rowData.some(cell => {
                if (cell === null || cell === undefined) return false;
                
                if (typeof cell === 'string') {
                    const trimmed = cell.trim();
                    return trimmed !== '' && trimmed !== '=""' && trimmed !== "=''";
                }
                
                if (typeof cell === 'number') {
                    return !isNaN(cell) && cell !== 0;
                }
                
                return true;
            });
            
            return !hasContent;
        };

        for (let i = 1; i < data.length; i++) {
            const rowData = data[i];
            
            if (isEmptyRow(rowData)) {
                continue;
            }

            const row = {};
            let hasData = false;

            headers.forEach((header, index) => {
                if (header && rowData[index] !== undefined && rowData[index] !== null) {
                    const formattedHeader = header.trim();
                    let value = rowData[index];
                    
                    if (typeof value === 'string') {
                        value = value.trim();
                        if (value === '' || value === '""' || value === "''") {
                            return;
                        }
                    }
                    
                    if (formattedHeader.includes('дата') || formattedHeader.includes('Дата') || 
                        formattedHeader.includes('Когда') || formattedHeader.includes('когда') ||
                        formattedHeader.toLowerCase().includes('date')) {
                        value = formatDate(value);
                    }
                    
                    if (value !== null && value !== undefined) {
                        row[formattedHeader] = value.toString();
                        hasData = true;
                    }
                }
            });

            if (hasData && Object.keys(row).length > 0) {
                rows.push(row);
            }
        }

        return rows;
    }

    formatDateForTitul(value) {
        if (!value) return '';
        
        if (typeof value === 'string' && value.match(/^\d{2}\.\d{2}\.\d{4}$/)) {
            return value;
        }
        
        try {
            let date;
            
            if (value instanceof Date) {
                date = value;
            } else if (typeof value === 'string') {
                if (value.includes('-')) {
                    const parts = value.split('-');
                    if (parts.length >= 3) {
                        date = new Date(parts[0], parts[1] - 1, parts[2]);
                    }
                } else if (value.includes('/')) {
                    const parts = value.split('/');
                    if (parts.length >= 3) {
                        if (parts[0] > 12) {
                            date = new Date(parts[2], parts[1] - 1, parts[0]);
                        } else {
                            date = new Date(parts[2], parts[0] - 1, parts[1]);
                        }
                    }
                } else {
                    date = new Date(value);
                }
            } else if (typeof value === 'number') {
                date = new Date((value - 25569) * 86400 * 1000);
            }
            
            if (date && !isNaN(date.getTime())) {
                const day = date.getDate().toString().padStart(2, '0');
                const month = (date.getMonth() + 1).toString().padStart(2, '0');
                const year = date.getFullYear();
                return `${day}.${month}.${year}`;
            }
        } catch (e) {
            console.warn('Не удалось преобразовать дату:', value);
        }
        
        return value ? value.toString() : '';
    }

    async fillFormWithFetch(formData, userId, templateLabel, fieldPrefix, index, debugMode) {
        const encodedLabel = encodeURIComponent(templateLabel);
        const url = `https://zt.titul24.ru/api/v01/public/users/${userId}/templates/${encodedLabel}/fill`;

        const formDataObj = new FormData();
        
        Object.entries(formData).forEach(([key, value]) => {
            if (value !== null && value !== undefined && value !== '') {
                const fieldName = fieldPrefix ? `${fieldPrefix}${key}` : key;
                
                let processedValue = value.toString();
                
                if (key.includes('дата') || key.includes('Дата') || 
                    key.includes('Когда') || key.includes('когда')) {
                    if (processedValue.match(/^\d{2}\.\d{2}\.\d{4}$/)) {
                    } else {
                        try {
                            const dateParts = processedValue.split(/[-/]/);
                            if (dateParts.length === 3) {
                                const day = dateParts[2].padStart(2, '0');
                                const month = dateParts[1].padStart(2, '0');
                                const year = dateParts[0];
                                processedValue = `${day}.${month}.${year}`;
                            }
                        } catch (e) {
                            console.warn('Не удалось преобразовать дату:', processedValue);
                        }
                    }
                }
                
                formDataObj.append(fieldName, processedValue);
            }
        });

        formDataObj.append('_t24_outputFormat', 'docx');
        formDataObj.append('label', templateLabel);

        if (debugMode) {
            const formDataString = [];
            for (let [key, value] of formDataObj.entries()) {
                formDataString.push(`${key}=${value}`);
            }
            this.showDebugInfo('Отправляемые данные:', formDataString.join('\n'));
        }

        try {
            const response = await fetch(url, {
                method: 'POST',
                body: formDataObj,
                mode: 'no-cors'
            });

            return await this.downloadViaIframe(formData, userId, templateLabel, fieldPrefix, index);

        } catch (error) {
            return await this.downloadViaIframe(formData, userId, templateLabel, fieldPrefix, index);
        }
    }

    async downloadViaIframe(formData, userId, templateLabel, fieldPrefix, index) {
        return new Promise((resolve, reject) => {
            const iframe = document.createElement('iframe');
            iframe.style.display = 'none';
            iframe.name = `form_target_${Date.now()}_${index}`;
            document.body.appendChild(iframe);

            const form = document.createElement('form');
            form.method = 'POST';
            form.target = iframe.name;
            form.action = `https://zt.titul24.ru/api/v01/public/users/${userId}/templates/${encodeURIComponent(templateLabel)}/fill`;
            form.enctype = 'multipart/form-data';

            Object.entries(formData).forEach(([key, value]) => {
                if (value !== null && value !== undefined && value !== '') {
                    const input = document.createElement('input');
                    input.type = 'hidden';
                    input.name = fieldPrefix ? `${fieldPrefix}${key}` : key;
                    
                    let processedValue = value.toString();
                    
                    if (key.includes('дата') || key.includes('Дата') || 
                        key.includes('Когда') || key.includes('когда')) {
                        if (processedValue.match(/^\d{2}\.\d{2}\.\d{4}$/)) {
                        } else {
                            try {
                                const dateParts = processedValue.split(/[-/]/);
                                if (dateParts.length === 3) {
                                    const day = dateParts[2].padStart(2, '0');
                                    const month = dateParts[1].padStart(2, '0');
                                    const year = dateParts[0];
                                    processedValue = `${day}.${month}.${year}`;
                                }
                            } catch (e) {
                                console.warn('Не удалось преобразовать дату:', processedValue);
                            }
                        }
                    }
                    
                    input.value = processedValue;
                    form.appendChild(input);
                }
            });

            const formatInput = document.createElement('input');
            formatInput.type = 'hidden';
            formatInput.name = '_t24_outputFormat';
            formatInput.value = 'docx';
            form.appendChild(formatInput);

            const labelInput = document.createElement('input');
            labelInput.type = 'hidden';
            labelInput.name = 'label';
            labelInput.value = templateLabel;
            form.appendChild(labelInput);

            document.body.appendChild(form);

            iframe.onload = () => {
                try {
                    const doc = iframe.contentDocument || iframe.contentWindow.document;
                    const blob = new Blob([doc.documentElement.outerHTML], { 
                        type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' 
                    });
                    
                    resolve({
                        success: true,
                        blob: blob,
                        fileName: `${templateLabel}_${index + 1}.docx`,
                        index: index,
                        template: templateLabel
                    });
                } catch (error) {
                    reject(error);
                } finally {
                    setTimeout(() => {
                        if (form.parentNode) document.body.removeChild(form);
                        if (iframe.parentNode) document.body.removeChild(iframe);
                    }, 1000);
                }
            };

            iframe.onerror = (error) => {
                if (form.parentNode) document.body.removeChild(form);
                if (iframe.parentNode) document.body.removeChild(iframe);
                reject(new Error('Ошибка загрузки документа'));
            };

            form.submit();

            setTimeout(() => {
                if (form.parentNode) document.body.removeChild(form);
                if (iframe.parentNode) document.body.removeChild(iframe);
                reject(new Error('Таймаут при загрузке документа'));
            }, 30000);
        });
    }

    showDebugInfo(title, content) {
        this.debugInfo.style.display = 'block';
        this.debugContent.textContent = `${title}\n${content}`;
    }

    showProgress(show, message = '') {
        this.progressContainer.style.display = show ? 'block' : 'none';
        if (show) {
            this.progressStatus.textContent = message;
        }
    }

    updateProgress(percent, message = '') {
        this.progressBar.style.width = `${percent}%`;
        this.progressPercent.textContent = `${percent}%`;
        if (message) {
            this.progressStatus.textContent = message;
        }
    }

    showStatus(message, type = 'info') {
        this.statusDiv.style.display = 'block';
        this.statusMessage.textContent = message;
        
        const alertClasses = {
            'info': 'alert-info',
            'success': 'alert-success',
            'error': 'alert-danger',
            'warning': 'alert-warning'
        };
        
        this.statusDiv.className = `alert ${alertClasses[type]}`;
        
        const icons = {
            'info': 'bi-info-circle',
            'success': 'bi-check-circle',
            'error': 'bi-exclamation-circle',
            'warning': 'bi-exclamation-triangle'
        };
        
        this.statusMessage.innerHTML = `<i class="bi ${icons[type]} me-2"></i>${message}`;
    }
}

// Глобальные функции для управления шаблонами
function addTemplate() {
    const templatesList = document.getElementById('templatesList');
    const newTemplate = document.createElement('div');
    newTemplate.className = 'template-item mb-2';
    newTemplate.innerHTML = `
        <div class="input-group">
            <span class="input-group-text">
                <i class="bi bi-template"></i>
            </span>
            <input type="text" class="form-control template-label" placeholder="Название шаблона" value="">
            <button class="btn btn-outline-danger remove-btn" type="button" onclick="removeTemplate(this)">
                <i class="bi bi-x-lg"></i>
            </button>
        </div>
    `;
    templatesList.appendChild(newTemplate);
}

function removeTemplate(button) {
    const templateItem = button.closest('.template-item');
    if (templateItem && document.querySelectorAll('.template-item').length > 1) {
        templateItem.remove();
    } else if (document.querySelectorAll('.template-item').length === 1) {
        alert('Должен остаться хотя бы один шаблон');
    }
}

// Инициализация при загрузке страницы
document.addEventListener('DOMContentLoaded', () => {
    window.formFiller = new FormFillerService();
});
