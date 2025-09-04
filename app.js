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
        this.allDocuments = {}; // Для хранения всех документов по шаблонам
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

            // Скрываем кнопку скачивания архива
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
        headerRow.appendChild(statusHeader);

        const actionHeader = document.createElement('th');
        actionHeader.textContent = 'Действия';
        actionHeader.className = 'text-center';
        actionHeader.style.width = '300px';
        headerRow.appendChild(actionHeader);

        // Данные столбцов
        headers.forEach(header => {
            const th = document.createElement('th');
            th.textContent = header;
            th.dataset.column = header;
            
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
            statusCell.innerHTML = '<span class="badge bg-secondary status-badge">Не обработано</span>';
            tr.appendChild(statusCell);

            // Действия
            const actionCell = document.createElement('td');
            actionCell.className = 'action-buttons';
            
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
            
            // Показываем кнопку скачивания архива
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
            
            // Сохраняем документ для архива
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

            // Показываем кнопку скачивания архива, если есть обработанные документы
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
            
            // Добавляем каждый документ в соответствующую папку шаблона
            for (const [templateName, documents] of Object.entries(this.allDocuments)) {
                const templateFolder = zip.folder(templateName);
                
                for (const [rowIndex, document] of Object.entries(documents)) {
                    if (document.success) {
                        const fileName = `Документ_${parseInt(rowIndex) + 1}.docx`;
                        templateFolder.file(fileName, document.blob);
                    }
                }
            }
            
            // Генерируем архив
            const content = await zip.generateAsync({type: "blob"});
            
            // Скачиваем архив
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

    // Функция для форматирования даты
    const formatDate = (value) => {
        if (!value) return '';
        
        // Если значение уже является датой в формате дд.мм.гггг
        if (typeof value === 'string' && value.match(/^\d{2}\.\d{2}\.\d{4}$/)) {
            return value;
        }
        
        // Пытаемся распарсить дату из различных форматов
        let date;
        if (value instanceof Date) {
            date = value;
        } else if (typeof value === 'string') {
            // Пробуем разные форматы дат
            if (value.includes('-')) {
                // Формат YYYY-MM-DD
                const parts = value.split('-');
                if (parts.length >= 3) {
                    date = new Date(parts[0], parts[1] - 1, parts[2].substring(0, 2));
                }
            } else if (value.includes('/')) {
                // Формат MM/DD/YYYY или DD/MM/YYYY
                const parts = value.split('/');
                if (parts.length >= 3) {
                    // Пытаемся определить, какой формат используется
                    if (parts[0] > 12) {
                        // Первая часть > 12 - вероятно DD/MM/YYYY
                        date = new Date(parts[2], parts[1] - 1, parts[0]);
                    } else {
                        // Первая часть <= 12 - вероятно MM/DD/YYYY
                        date = new Date(parts[2], parts[0] - 1, parts[1]);
                    }
                }
            } else {
                // Пробуем распарсить как есть
                date = new Date(value);
            }
        } else if (typeof value === 'number') {
            // Excel дата (количество дней с 1 января 1900 года)
            date = new Date((value - 25569) * 86400 * 1000);
        }
        
        if (date && !isNaN(date.getTime())) {
            const day = date.getDate().toString().padStart(2, '0');
            const month = (date.getMonth() + 1).toString().padStart(2, '0');
            const year = date.getFullYear();
            return `${day}.${month}.${year}`;
        }
        
        // Если не удалось распарсить, возвращаем исходное значение
        return value;
    };

    for (let i = 1; i < data.length; i++) {
        const rowData = data[i];
        if (rowData.length === 0) continue;

        const row = {};
        headers.forEach((header, index) => {
            if (header && rowData[index] !== undefined) {
                const formattedHeader = header.trim();
                let value = rowData[index] !== null ? rowData[index].toString() : '';
                
                // Форматируем даты для соответствующих полей
                if (formattedHeader.includes('дата') || formattedHeader.includes('Дата') || 
                    formattedHeader.includes('Когда') || formattedHeader.includes('когда')) {
                    value = formatDate(value);
                }
                
                row[formattedHeader] = value;
            }
        });

        if (Object.keys(row).length > 0) {
            rows.push(row);
        }
    }

    return rows;
	}

    async fillFormWithFetch(formData, userId, templateLabel, fieldPrefix, index, debugMode) {
        const encodedLabel = encodeURIComponent(templateLabel);
        const url = `https://zt.titul24.ru/api/v01/public/users/${userId}/templates/${encodedLabel}/fill`;

        const formDataObj = new FormData();
        
        Object.entries(formData).forEach(([key, value]) => {
            if (value !== null && value !== undefined) {
                const fieldName = fieldPrefix ? `${fieldPrefix}${key}` : key;
                formDataObj.append(fieldName, value.toString());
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
                if (value !== null && value !== undefined) {
                    const input = document.createElement('input');
                    input.type = 'hidden';
                    input.name = fieldPrefix ? `${fieldPrefix}${key}` : key;
                    input.value = value.toString();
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