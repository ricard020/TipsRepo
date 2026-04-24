// Main application logic
document.addEventListener('DOMContentLoaded', () => {
    console.log('Tips Repository Dashboard initialized');
    const API_URL = 'http://localhost:3000/api';

    // Helper for XSS protection
    const escapeHTML = (str) => {
        if (!str) return '';
        return String(str).replace(/[&<>'"]/g, 
            tag => ({
                '&': '&amp;',
                '<': '&lt;',
                '>': '&gt;',
                "'": '&#39;',
                '"': '&quot;'
            }[tag]));
    };

    // --- GLOBAL VARIABLES ---
    let categoriesData = [];
    let tipFiles = [];
    let tipLinks = [];
    let existingFilesToDelete = [];
    let isEditMode = false;
    let activeCategory = null;
    let activeSubcategory = null;
    let totalTipsCount = 0;

    // Pagination State
    let currentPage = 1;
    const itemsPerPage = 9;
    let currentTipsDataset = []; // Store the current filtered dataset


    // --- Toast Notification Logic ---
    function showToast(message, type = 'info') {
        const container = document.getElementById('toast-container');
        if (!container) return;

        const toast = document.createElement('div');
        // Base styles for toast card with refined entry animation
        toast.className = `min-w-[300px] pointer-events-auto flex items-center gap-3 px-4 py-3 rounded-lg shadow-lg border animate-slide-in-right transform transition-all duration-500 ease-out dark:bg-slate-800 dark:border-slate-600 ${type === 'success' ? 'bg-surface border-green-500/30 text-text-main' :
            type === 'error' ? 'bg-surface border-red-500/30 text-text-main' :
                'bg-surface border-primary/30 text-text-main'
            }`;

        // Icon based on type
        const iconName = type === 'success' ? 'check_circle' : type === 'error' ? 'error' : 'info';
        const iconColor = type === 'success' ? 'text-green-500' : type === 'error' ? 'text-red-500' : 'text-primary';

        toast.innerHTML = `
            <span class="material-symbols-outlined ${iconColor} text-[24px]">${iconName}</span>
            <div class="flex flex-col">
                <span class="text-sm font-medium leading-tight">${message}</span>
            </div>
            <!-- Close button removed as requested -->
        `;

        container.appendChild(toast);

        // Auto remove after 3s
        setTimeout(() => {
            toast.classList.add('opacity-0', 'translate-x-[100%]');
            setTimeout(() => toast.remove(), 300);
        }, 3000);
    }

    // --- Modal Service Functions ---
    // Returns Promise<boolean>
    function showConfirm(title, message, isAlert = false) {
        return new Promise((resolve) => {
            const modal = document.getElementById('confirm-modal');
            const titleEl = document.getElementById('confirm-title');
            const msgEl = document.getElementById('confirm-message');
            const cancelBtn = document.getElementById('confirm-cancel-btn');
            const okBtn = document.getElementById('confirm-ok-btn');

            titleEl.textContent = title;
            msgEl.innerHTML = message; // Use innerHTML for <b> tags

            if (isAlert) {
                cancelBtn.classList.add('hidden');
                okBtn.textContent = 'Entendido';
            } else {
                cancelBtn.classList.remove('hidden');
                okBtn.textContent = 'Aceptar';
            }

            modal.classList.remove('hidden');

            const handleKeyDown = (e) => {
                if (e.key === 'Escape') {
                    e.preventDefault();
                    if (!modal.classList.contains('hidden')) {
                        cancelBtn.click();
                    }
                }
            };
            document.addEventListener('keydown', handleKeyDown);

            const cleanup = () => {
                cancelBtn.onclick = null;
                okBtn.onclick = null;
                document.removeEventListener('keydown', handleKeyDown);
                modal.classList.add('hidden');
            };

            cancelBtn.onclick = () => {
                cleanup();
                resolve(false);
            };

            okBtn.onclick = () => {
                cleanup();
                resolve(true);
            };
        });
    }

    // Returns Promise<string|null>
    function showPrompt(title, message, initialValue = '') {
        return new Promise((resolve) => {
            const modal = document.getElementById('prompt-modal');
            const titleEl = document.getElementById('prompt-title');
            const msgEl = document.getElementById('prompt-message');
            const inputEl = document.getElementById('prompt-input');
            const cancelBtn = document.getElementById('prompt-cancel-btn');
            const okBtn = document.getElementById('prompt-ok-btn');

            titleEl.innerHTML = title; // Use innerHTML for <b> tags
            msgEl.innerHTML = message;
            inputEl.value = initialValue;
            modal.classList.remove('hidden');
            setTimeout(() => {
                inputEl.focus();
                // Move cursor to the end
                const len = inputEl.value.length;
                inputEl.setSelectionRange(len, len);
            }, 50);


            const handleKeyDown = (e) => {
                if (e.key === 'Escape') {
                    if (!modal.classList.contains('hidden')) {
                        cancelBtn.click();
                    }
                }
            };
            // Use capture to let input's own keydown fire first if needed, 
            // but here we just want global escape support even if focus is lost
            document.addEventListener('keydown', handleKeyDown);

            const cleanup = () => {
                cancelBtn.onclick = null;
                okBtn.onclick = null;
                inputEl.onkeydown = null;
                document.removeEventListener('keydown', handleKeyDown);
                modal.classList.add('hidden');
            };

            cancelBtn.onclick = () => {
                cleanup();
                resolve(null);
            };

            okBtn.onclick = () => {
                const val = inputEl.value.trim();
                cleanup();
                resolve(val);
            };

            // Allow Enter to submit
            inputEl.onkeydown = (e) => {
                if (e.key === 'Enter') okBtn.click();
                // Escape is handled by global listener usually, but to be sure:
                if (e.key === 'Escape') e.stopPropagation(); // Let global handle or handle here. 
                // Actually, duplicate handling is fine as cleanup removes listener.
            };
        });
    }

    // --- Theme Toggle Logic ---
    const themeToggleBtn = document.getElementById('theme-toggle');
    if (themeToggleBtn) {
        const htmlElement = document.documentElement;
        const iconSpan = themeToggleBtn.querySelector('span');
        const savedTheme = localStorage.getItem('theme');

        if (savedTheme === 'light') {
            htmlElement.classList.remove('dark');
            if (iconSpan) iconSpan.textContent = 'light_mode';
        } else {
            htmlElement.classList.add('dark');
            if (iconSpan) iconSpan.textContent = 'dark_mode';
        }

        themeToggleBtn.addEventListener('click', () => {
            if (htmlElement.classList.contains('dark')) {
                htmlElement.classList.remove('dark');
                localStorage.setItem('theme', 'light');
                if (iconSpan) iconSpan.textContent = 'light_mode';
            } else {
                htmlElement.classList.add('dark');
                localStorage.setItem('theme', 'dark');
                if (iconSpan) iconSpan.textContent = 'dark_mode';
            }
        });
    }

    // --- Info Modal Logic ---
    const infoBtn = document.getElementById('info-btn');
    const infoModal = document.getElementById('info-modal');
    if (infoBtn && infoModal) {
        infoBtn.addEventListener('click', () => infoModal.classList.remove('hidden'));
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape' && !infoModal.classList.contains('hidden')) {
                infoModal.classList.add('hidden');
            }
        });
    }

    // --- Manage Categories Modal Logic ---
    const manageCategoriesBtn = document.getElementById('manage-categories-btn');
    const manageCategoriesModal = document.getElementById('manage-categories-modal');
    if (manageCategoriesBtn && manageCategoriesModal) {
        manageCategoriesBtn.addEventListener('click', () => manageCategoriesModal.classList.remove('hidden'));
    }

    // --- Add Tip Modal Logic (Custom Dropdowns) ---
    const addTipBtn = document.getElementById('btn-add-tip');
    const addTipModal = document.getElementById('add-tip-modal');

    // Elements for Custom Selects
    const catTrigger = document.getElementById('trigger-category');
    const catList = document.getElementById('list-category');
    const catInput = document.getElementById('input-category');
    const catText = document.getElementById('text-category');
    const catArrow = document.getElementById('arrow-category');

    const subTrigger = document.getElementById('trigger-subcategory');
    const subList = document.getElementById('list-subcategory');
    const subInput = document.getElementById('input-subcategory');
    const subText = document.getElementById('text-subcategory');
    const subArrow = document.getElementById('arrow-subcategory');

    // Utils for Custom Select
    function toggleSelect(trigger, list, arrow) {
        const isOpen = !list.classList.contains('hidden');
        closeAllSelects(); // Close others first
        if (!isOpen) {
            list.classList.remove('hidden');
            if (arrow) arrow.classList.add('rotate-180');
            trigger.classList.add('ring-2', 'ring-primary');
        }
    }

    function closeSelect(trigger, list, arrow) {
        list.classList.add('hidden');
        if (arrow) arrow.classList.remove('rotate-180');
        trigger.classList.remove('ring-2', 'ring-primary');
    }

    function closeAllSelects() {
        if (catList && !catList.classList.contains('hidden')) closeSelect(catTrigger, catList, catArrow);
        if (subList && !subList.classList.contains('hidden')) closeSelect(subTrigger, subList, subArrow);
    }

    // Populate Functions
    function populateCategoryDropdown() {
        if (!catList) return;
        catList.innerHTML = '';

        // Reset Inputs
        catInput.value = '';
        catText.textContent = 'Seleccionar categoría...';
        catText.className = 'truncate block text-slate-400/50 dark:text-text-muted/30'; // Placeholder style

        // Reset Subcat
        resetSubcategory();

        if (categoriesData.length === 0) {
            catList.innerHTML = '<div class="p-3 text-sm text-text-muted italic text-center">No hay categorías</div>';
            return;
        }

        categoriesData.forEach(cat => {
            const item = document.createElement('div');
            item.className = 'px-4 py-3 text-sm text-text-main hover:bg-blue-600 hover:text-white cursor-pointer transition-colors flex items-center gap-2';
            item.innerHTML = `<span>${cat.name}</span>`;

            item.onclick = () => {
                // Select Category
                catInput.value = cat.name;
                catText.textContent = cat.name;
                catText.className = 'truncate block text-text-main font-medium'; // Active style
                closeSelect(catTrigger, catList, catArrow);

                // Populate Subcategory
                populateSubcategoryDropdown(cat.name);
            };
            catList.appendChild(item);
        });
    }

    function resetSubcategory() {
        subInput.value = '';
        subText.textContent = 'Seleccionar subcategoría...';
        subText.className = 'truncate block text-slate-400/50 dark:text-text-muted/30';
        subTrigger.disabled = true;
        subTrigger.classList.add('opacity-50', 'cursor-not-allowed');
        subList.innerHTML = '';
    }

    function populateSubcategoryDropdown(parentCatName) {
        // Enable
        subTrigger.disabled = false;
        subTrigger.classList.remove('opacity-50', 'cursor-not-allowed');
        subList.innerHTML = '';
        subInput.value = '';
        subText.textContent = 'Seleccionar subcategoría...';
        subText.className = 'truncate block text-slate-400/50 dark:text-text-muted/30';

        const category = categoriesData.find(c => c.name === parentCatName);
        if (!category || !category.subcategories || category.subcategories.length === 0) {
            subList.innerHTML = '<div class="p-3 text-sm text-text-muted italic text-center">Sin subcategorías</div>';
            return;
        }

        category.subcategories.forEach(sub => {
            const item = document.createElement('div');
            item.className = 'px-4 py-3 text-sm text-text-main hover:bg-blue-600 hover:text-white cursor-pointer transition-colors flex items-center gap-2';
            item.innerHTML = `<span>${sub.name}</span>`;

            item.onclick = () => {
                subInput.value = sub.name;
                subText.textContent = sub.name;
                subText.className = 'truncate block text-text-main font-medium';
                closeSelect(subTrigger, subList, subArrow);
            };
            subList.appendChild(item);
        });
    }

    // Event Listeners for Custom Selects
    if (catTrigger) {
        catTrigger.addEventListener('click', (e) => {
            e.stopPropagation();
            toggleSelect(catTrigger, catList, catArrow);
        });
    }

    if (subTrigger) {
        subTrigger.addEventListener('click', (e) => {
            e.stopPropagation();
            if (!subTrigger.disabled) toggleSelect(subTrigger, subList, subArrow);
        });
    }

    // Close on click outside
    document.addEventListener('click', (e) => {
        if (catTrigger && !catTrigger.contains(e.target) && !catList.contains(e.target)) {
            if (!catList.classList.contains('hidden')) closeSelect(catTrigger, catList, catArrow);
        }
        if (subTrigger && !subTrigger.contains(e.target) && !subList.contains(e.target)) {
            if (!subList.classList.contains('hidden')) closeSelect(subTrigger, subList, subArrow);
        }
    });

    // --- State & Handlers for Files and Links ---
    // Variables moved to Global Section

    const fileInput = document.getElementById('tip-file-input');
    const filesListContainer = document.getElementById('tip-files-list');
    const uploadZone = fileInput ? fileInput.closest('.group') : null;

    const linkTitleInput = document.getElementById('tip-link-title');
    const linkUrlInput = document.getElementById('tip-link-url');
    const addLinkBtn = linkUrlInput ? linkUrlInput.parentElement.nextElementSibling : null; // The button is next to the wrapper
    const linksListContainer = document.getElementById('tip-links-list');

    // -- File Handling --
    function handleFiles(newFiles) {
        Array.from(newFiles).forEach(file => {
            // Check duplicates
            if (!tipFiles.some(f => f.name === file.name && f.size === file.size)) {
                tipFiles.push(file);
            }
        });
        renderTipFiles();
    }

    function renderTipFiles() {
        if (!filesListContainer) return;
        filesListContainer.innerHTML = '';
        tipFiles.forEach((file, index) => {
            const item = document.createElement('div');
            item.className = 'flex items-center justify-between p-2 bg-background/50 dark:bg-slate-700/50 rounded-md text-sm border border-border-color dark:border-slate-600 animate-fade-in';
            item.innerHTML = `
                <div class="flex items-center gap-2 truncate">
                    <span class="material-symbols-outlined text-primary text-[18px]">description</span>
                    <span class="truncate text-text-main">${escapeHTML(file.name)}</span>
                    <span class="text-xs text-text-muted">(${(file.size / 1024).toFixed(1)} KB)</span>
                </div>
                <button type="button" class="text-text-muted hover:text-red-400 transition-colors" data-idx="${index}">
                    <span class="material-symbols-outlined text-[18px]">close</span>
                </button>
            `;
            item.querySelector('button').onclick = () => {
                tipFiles.splice(index, 1);
                renderTipFiles();
            };
            filesListContainer.appendChild(item);
        });
    }

    if (uploadZone && fileInput) {
        uploadZone.addEventListener('click', () => fileInput.click());
        fileInput.addEventListener('click', e => e.stopPropagation()); // prevent double trigger if nested
        fileInput.addEventListener('change', () => {
            handleFiles(fileInput.files);
            fileInput.value = ''; // Reset
        });

        // Drag & Drop
        uploadZone.addEventListener('dragover', (e) => {
            e.preventDefault();
            uploadZone.classList.add('bg-hover-state', 'dark:bg-slate-700');
        });
        uploadZone.addEventListener('dragleave', (e) => {
            e.preventDefault();
            uploadZone.classList.remove('bg-hover-state', 'dark:bg-slate-700');
        });
        uploadZone.addEventListener('drop', (e) => {
            e.preventDefault();
            uploadZone.classList.remove('bg-hover-state', 'dark:bg-slate-700');
            if (e.dataTransfer.files.length) {
                handleFiles(e.dataTransfer.files);
            }
        });
    }

    // -- Link Handling --
    function renderTipLinks() {
        if (!linksListContainer) return;
        linksListContainer.innerHTML = '';
        tipLinks.forEach((link, index) => {
            const item = document.createElement('div');
            item.className = 'flex items-center justify-between p-2 bg-background/50 dark:bg-slate-700/50 rounded-md text-sm border border-border-color dark:border-slate-600 animate-fade-in';
            item.innerHTML = `
                <div class="flex items-center gap-2 truncate">
                    <!-- Icon removed -->
                    <div class="flex flex-col">
                        <span class="font-medium text-text-main leading-tight">${escapeHTML(link.title || 'Enlace')}</span>
                        <a href="${escapeHTML(link.url)}" target="_blank" class="text-xs text-text-muted hover:underline truncate max-w-[200px]">${escapeHTML(link.url)}</a>
                    </div>
                </div>
                <div class="flex items-center gap-1">
                    <button type="button" class="btn-edit-link text-text-muted hover:text-blue-400 transition-colors p-1" title="Editar">
                        <span class="material-symbols-outlined text-[18px]">edit</span>
                    </button>
                    <button type="button" class="btn-delete-link text-text-muted hover:text-red-400 transition-colors p-1" title="Eliminar">
                        <span class="material-symbols-outlined text-[18px]">delete</span>
                    </button>
                </div>
            `;

            // Delete Action
            item.querySelector('.btn-delete-link').onclick = () => {
                tipLinks.splice(index, 1);
                renderTipLinks();
            };

            // Edit Action
            item.querySelector('.btn-edit-link').onclick = () => {
                // Populate inputs
                linkTitleInput.value = link.title;
                linkUrlInput.value = link.url;
                // Remove from list so it can be re-added (updated)
                tipLinks.splice(index, 1);
                renderTipLinks();
                // Focus title for convenience
                linkTitleInput.focus();
            };

            linksListContainer.appendChild(item);
        });
    }

    if (addLinkBtn) {
        addLinkBtn.addEventListener('click', (e) => {
            e.preventDefault(); // prevent unwanted behaviors
            const url = linkUrlInput.value.trim();
            const title = linkTitleInput.value.trim();
            if (!url) return;

            tipLinks.push({ url, title });
            linkUrlInput.value = '';
            linkTitleInput.value = '';
            renderTipLinks();
        });
    }

    // --- Submit Logic (Handles both Add and Edit) ---
    const submitTipBtn = document.getElementById('submit-tip-btn');
    // isEditMode moved to Global Section

    if (submitTipBtn) {
        submitTipBtn.addEventListener('click', async () => {
            // Get tip ID (will be empty for new tips)
            const tipId = document.getElementById('tip-id').value;

            // Validate
            const category = catInput.value;
            const subcategory = subInput.value;
            const title = document.getElementById('tip-name').value.trim();
            const description = document.getElementById('tip-description').value.trim();
            const solution = document.getElementById('tip-solution').value.trim();

            if (!category || !subcategory || !title || !description) {
                showToast('Por favor completa los campos obligatorios.', 'error');
                return;
            }

            // Lock UI
            submitTipBtn.disabled = true;
            const originalText = submitTipBtn.textContent;
            submitTipBtn.innerHTML = '<span class="material-symbols-outlined animate-spin">refresh</span> Guardando...';

            try {
                const formData = new FormData();
                formData.append('category', category);
                formData.append('subcategory', subcategory);
                formData.append('title', title);
                formData.append('description', description);
                formData.append('solution', solution);
                formData.append('externalLinks', JSON.stringify(tipLinks));

                // Append deletion list
                if (isEditMode && existingFilesToDelete.length > 0) {
                    formData.append('filesToDelete', JSON.stringify(existingFilesToDelete));
                }

                tipFiles.forEach(file => {
                    formData.append('resources', file);
                });

                // Determine if we're editing or creating
                const isEdit = tipId && tipId.trim() !== '';
                const url = isEdit ? `${API_URL}/tips/${encodeURIComponent(tipId)}` : `${API_URL}/tips`;
                const method = isEdit ? 'PUT' : 'POST';

                const res = await fetch(url, {
                    method: method,
                    body: formData
                });

                const resultData = await res.json();

                if (res.ok) {
                    showToast(isEdit ? 'Tip actualizado exitosamente' : 'Tip guardado exitosamente', 'success');

                    // If editing, update the view modal content immediately with full re-render
                    if (isEdit && resultData.tip) {
                        const viewModal = document.getElementById('view-tip-modal');
                        if (viewModal && !viewModal.classList.contains('hidden')) {
                            // Update global state
                            currentViewingTip = resultData.tip;
                            // Re-render the entire modal with fresh data from server (includes new resources/links)
                            openViewTipModal(resultData.tip);
                        }
                    }

                    // Reset Form
                    resetTipForm();

                    // Close add modal always
                    addTipModal.classList.add('hidden');

                    // Only close view modal we are NOT in edit mode (i.e., creating new)
                    if (!isEdit) {
                        const viewModal = document.getElementById('view-tip-modal');
                        if (viewModal) viewModal.classList.add('hidden');
                    }

                    // Refresh grid to reflect changes
                    fetchTips();
                } else {
                    // Extract error from JSON if available (already parsed above if successful, but here if failed)
                    // If res.ok is false, we haven't consumed body yet ideally, but fetch only allows reading once.
                    // Actually, we called res.json() at the start.
                    // But wait, await res.json() consumes the stream. I need to be careful not to double read.
                    // Let's safe fix: I'll read json ONCE.

                    showToast(resultData.error || 'Error al guardar el tip', 'error');
                }
            } catch (err) {
                console.error(err);
                showToast('Error de conexión o procesamiento', 'error');
            } finally {
                submitTipBtn.disabled = false;
                submitTipBtn.textContent = originalText;
            }
        });
    }

    // Function to reset the tip form
    function resetTipForm() {
        document.getElementById('tip-id').value = '';
        document.getElementById('tip-name').value = '';
        document.getElementById('tip-description').value = '';
        document.getElementById('tip-solution').value = '';
        document.getElementById('add-tip-modal-title').textContent = 'Registrar Nuevo Tip';
        submitTipBtn.textContent = 'Añadir Tip';

        // Reset inputs
        if (fileInput) fileInput.value = '';

        // Reset Category Dropdowns
        catInput.value = '';
        catText.textContent = 'Seleccionar categoría...';
        catText.className = 'truncate block text-slate-400/50 dark:text-text-muted/30';
        resetSubcategory();

        // Reset Links Inputs
        document.getElementById('tip-link-title').value = '';
        document.getElementById('tip-link-url').value = '';

        // Clean arrays
        tipFiles = [];
        tipLinks = [];
        existingFilesToDelete = [];
        isEditMode = false;

        renderTipFiles();
        renderTipLinks();

        // Hide existing files container
        const existingContainer = document.getElementById('existing-files-list');
        if (existingContainer) {
            existingContainer.innerHTML = '';
            existingContainer.classList.add('hidden');
        }

        // Reset z-index to normal
        if (addTipModal) {
            addTipModal.style.zIndex = '50';
        }
    }

    // Open modal for adding new tip
    if (addTipBtn && addTipModal) {
        addTipBtn.addEventListener('click', () => {
            resetTipForm();
            populateCategoryDropdown(); // Cargar categorías cuando se abre el modal
            addTipModal.classList.remove('hidden');
        });
    }

    // Global Modal Escape Handler (Priority Management)
    document.addEventListener('keydown', (e) => {
        if (e.key !== 'Escape') return;

        const confirmModal = document.getElementById('confirm-modal');
        const promptModal = document.getElementById('prompt-modal');
        const infoModal = document.getElementById('info-modal');

        // Priority 1: Dialogs (Confirm/Prompt)
        if (!confirmModal.classList.contains('hidden') || !promptModal.classList.contains('hidden')) {
            return; // Handled by their specific listeners
        }

        // Priority 2: Full Screen Modals
        if (addTipModal && !addTipModal.classList.contains('hidden')) {
            addTipModal.classList.add('hidden');
            return;
        }

        if (manageCategoriesModal && !manageCategoriesModal.classList.contains('hidden')) {
            manageCategoriesModal.classList.add('hidden');
            return;
        }

        if (infoModal && !infoModal.classList.contains('hidden')) {
            infoModal.classList.add('hidden');
            return;
        }
    });

    // --- Search Input Logic ---
    const searchInput = document.getElementById('search-input');
    const clearSearchBtn = document.getElementById('clear-search');
    if (searchInput && clearSearchBtn) {
        const toggleClearBtn = () => {
            if (searchInput.value.length > 0) {
                clearSearchBtn.classList.remove('opacity-0', 'pointer-events-none');
            } else {
                clearSearchBtn.classList.add('opacity-0', 'pointer-events-none');
            }
        };
        searchInput.addEventListener('input', toggleClearBtn);
        clearSearchBtn.addEventListener('click', () => {
            searchInput.value = '';
            toggleClearBtn();
            searchInput.focus();
        });
    }

    // --- Category Management & Rendering Logic (Server Based) ---
    const categoriesContainer = document.getElementById('categories-container');
    const manageCategoriesListAPI = document.getElementById('manage-categories-list');

    // Track active selection
    // let activeCategory = null; // Moved to global variables section above
    // let activeSubcategory = null; // Moved to global variables section above
    let lastToggledCategory = null;

    // Fetch Categories from Server
    async function fetchCategories() {
        try {
            const response = await fetch(`${API_URL}/categories`);
            if (!response.ok) throw new Error('Failed to fetch categories');
            categoriesData = await response.json();
            renderSidebarCategories();
            renderManageModalCategories();
            updateDashboardStats();
        } catch (error) {
            console.error('Error fetching data:', error);
            const errHTML = '<p class="text-xs text-red-400 p-4">Error: No se pudo conectar con el servidor local (node server.js).</p>';
            if (categoriesContainer) categoriesContainer.innerHTML = errHTML;
            if (manageCategoriesListAPI) manageCategoriesListAPI.innerHTML = errHTML;
        }
    }

    function renderSidebarCategories() {
        if (!categoriesContainer) return;
        categoriesContainer.innerHTML = '';

        // "All" Option
        const allBtn = document.createElement('button');
        const isAllActive = !activeCategory && !activeSubcategory;
        allBtn.className = `flex items-center gap-3 w-full px-3 py-2.5 rounded-lg transition-all duration-200 mb-2 group ${isAllActive
            ? 'bg-blue-500/15 dark:bg-blue-500/20 text-blue-600 dark:text-blue-400'
            : 'text-text-muted hover:text-text-main hover:bg-hover-state'
            }`;
        allBtn.innerHTML = `
            <span class="material-symbols-outlined text-[20px] ${isAllActive ? '' : 'group-hover:text-primary'} transition-colors">grid_view</span>
            <span class="text-sm font-bold">Todos</span>
        `;
        allBtn.onclick = () => {
            activeCategory = null;
            activeSubcategory = null;
            renderTips(allTipsData);
            renderSidebarCategories(); // Re-render to update active states
        };
        categoriesContainer.appendChild(allBtn);

        categoriesData.forEach(cat => {
            const categoryDiv = document.createElement('div');
            categoryDiv.className = 'flex flex-col';

            // Check if this category is active (but no subcategory selected)
            const isCatActive = activeCategory === cat.name && !activeSubcategory;
            // Check if category has an active subcategory
            const hasActiveSubcat = activeCategory === cat.name && activeSubcategory;

            const catBtn = document.createElement('button');
            catBtn.className = `flex items-center justify-between w-full px-3 py-2.5 rounded-lg transition-all duration-200 group ${isCatActive
                ? 'bg-blue-500/15 dark:bg-blue-500/20 text-blue-600 dark:text-blue-400'
                : hasActiveSubcat
                    ? 'bg-blue-100 dark:bg-blue-500/20 text-blue-600 dark:text-blue-400'
                    : 'text-text-muted hover:bg-hover-state hover:text-text-main'
                }`;

            // Subcontainer logic
            const subsContainerId = `subs-${cat.name.replace(/\\s+/g, '-')}`;

            catBtn.onclick = () => {
                // Set active category
                activeCategory = cat.name;
                activeSubcategory = null;
                lastToggledCategory = cat.name;

                filterTipsByCategory(cat.name);
                cat.expanded = !cat.expanded;

                // Re-render to update all active states
                renderSidebarCategories();
            };

            catBtn.innerHTML = `
                <div class="flex items-center gap-3">
                    <span class="folder-icon material-symbols-outlined icon-filled text-primary transition-transform duration-300 ${cat.name === lastToggledCategory ? 'animate-icon-fade' : ''}">${cat.expanded ? 'folder_open' : 'folder'}</span>
                    <span class="text-sm font-medium">${cat.name}</span>
                </div>
                <div class="flex items-center gap-2">
                    ${!cat.expanded && cat.subcategories.length > 0
                    ? `<span class="${isCatActive || hasActiveSubcat ? 'bg-blue-500/20 text-blue-600 dark:text-blue-400' : 'bg-badge-bg text-text-muted'} text-[10px] font-bold px-2 py-0.5 rounded-full transition-colors">${cat.subcategories.length}</span>`
                    : ''}
                    <span class="arrow-icon material-symbols-outlined text-[18px] ${isCatActive || hasActiveSubcat ? '' : 'text-text-muted'} transition-transform duration-300 ease-out ${cat.expanded ? 'rotate-180' : ''}">${cat.expanded ? 'expand_less' : 'expand_more'}</span>
                </div>
            `;
            categoryDiv.appendChild(catBtn);

            // Always render subcontainer with smooth animation
            const subsContainer = document.createElement('div');
            subsContainer.id = subsContainerId;
            subsContainer.className = `flex flex-col ml-4 pl-3 border-l border-border-color overflow-hidden transition-all duration-300 ease-out ${cat.expanded
                ? 'max-h-[500px] opacity-100 mt-1'
                : 'max-h-0 opacity-0'
                }`;
            subsContainer.style.transitionProperty = 'max-height, opacity, margin-top';

            if (cat.subcategories.length === 0) {
                const emptyMsg = document.createElement('p');
                emptyMsg.className = 'text-xs text-text-muted italic py-1 px-3';
                emptyMsg.textContent = 'Sin subcategorías';
                subsContainer.appendChild(emptyMsg);
            } else {
                cat.subcategories.forEach(sub => {
                    const isSubActive = activeCategory === cat.name && activeSubcategory === sub.name;

                    const subBtn = document.createElement('button');
                    subBtn.className = `flex items-center justify-between w-full px-3 py-2 rounded-lg transition-all duration-200 text-sm group ${isSubActive
                        ? 'bg-blue-400/15 dark:bg-blue-400/20 text-blue-500 dark:text-blue-300'
                        : 'text-text-muted hover:text-text-main hover:bg-hover-state'
                        }`;
                    subBtn.innerHTML = `
                        <div class="flex items-center gap-2">
                            <span class="material-symbols-outlined icon-filled text-text-muted text-[16px]">label</span>
                            <span>${sub.name}</span>
                        </div>
                    `;
                    subBtn.onclick = (e) => {
                        e.stopPropagation(); // Prevent category toggle
                        activeCategory = cat.name;
                        activeSubcategory = sub.name;
                        filterTipsByCategory(cat.name, sub.name);
                        renderSidebarCategories(); // Re-render to update active states
                    };
                    subsContainer.appendChild(subBtn);
                });
            }
            categoryDiv.appendChild(subsContainer);

            categoriesContainer.appendChild(categoryDiv);
        });
    }

    function renderManageModalCategories() {
        if (!manageCategoriesListAPI) return;
        manageCategoriesListAPI.innerHTML = '';

        if (categoriesData.length === 0) {
            manageCategoriesListAPI.innerHTML = `
                <div class="p-8 flex flex-col items-center justify-center text-text-muted gap-2">
                    <span class="material-symbols-outlined text-4xl opacity-20">folder_off</span>
                    <p class="text-sm">No hay categorías. Crea una arriba.</p>
                </div>`;
            return;
        }

        categoriesData.forEach(cat => {
            const itemHTML = document.createElement('div');
            itemHTML.className = 'flex flex-col border-b border-border-color last:border-0 bg-background/20 dark:bg-slate-800 border-b dark:border-slate-700';

            // Sublist Container (Defined early to be referenced in click handler)
            const subList = document.createElement('div');
            subList.className = 'flex flex-col bg-background/10 dark:bg-black/20 pl-12 overflow-hidden transition-all duration-300 ease-in-out max-h-0 opacity-0';

            // Main Row
            const row = document.createElement('div');
            row.className = 'flex items-center justify-between p-4 hover:bg-hover-state dark:hover:bg-slate-700 transition-colors group cursor-pointer'; // Add cursor-pointer to row for better UX

            row.innerHTML = `
                <div class="flex items-center gap-3 select-none">
                     <span class="material-symbols-outlined text-text-muted arrow-icon transition-transform duration-300">expand_more</span>
                     <span class="material-symbols-outlined icon-filled text-primary text-[22px] folder-icon-manage">folder</span>
                     <span class="font-medium text-text-main">${cat.name}</span>
                </div>
                <div class="flex items-center gap-1 opacity-60 group-hover:opacity-100 transition-opacity">
                     <!-- Add Subcategory Action -->
                     <button class="add-sub-btn p-2 text-text-muted hover:text-primary transition-colors" title="Añadir Subcategoría">
                        <span class="material-symbols-outlined text-[20px]">add_circle</span>
                     </button>
                     <!-- Edit Action -->
                     <button class="edit-cat-btn p-2 text-text-muted hover:text-blue-400 transition-colors" title="Editar Categoría">
                        <span class="material-symbols-outlined text-[20px]">edit</span>
                     </button>
                     <!-- Delete Action -->
                     <button class="delete-cat-btn p-2 text-text-muted hover:text-red-400 transition-colors" title="Eliminar Categoría">
                        <span class="material-symbols-outlined text-[20px]">delete</span>
                     </button>
                </div>
            `;

            // Toggle Logic
            row.addEventListener('click', (e) => {
                // Prevent toggle if clicking actions
                if (e.target.closest('button')) return;

                const isExpanded = subList.classList.contains('max-h-[500px]');
                const arrow = row.querySelector('.arrow-icon');

                if (isExpanded) {
                    subList.classList.remove('max-h-[500px]', 'opacity-100');
                    subList.classList.add('max-h-0', 'opacity-0');
                    if (arrow) arrow.classList.remove('rotate-180');

                    // Icon Toggle Close
                    const iconInfo = row.querySelector('.folder-icon-manage');
                    if (iconInfo) {
                        iconInfo.textContent = 'folder';
                        iconInfo.classList.add('animate-icon-fade');
                        // Remove animation class after it plays to allow re-playing
                        setTimeout(() => iconInfo.classList.remove('animate-icon-fade'), 300);
                    }
                } else {
                    subList.classList.remove('max-h-0', 'opacity-0');
                    subList.classList.add('max-h-[500px]', 'opacity-100');
                    if (arrow) arrow.classList.add('rotate-180');

                    // Icon Toggle Open
                    const iconInfo = row.querySelector('.folder-icon-manage');
                    if (iconInfo) {
                        iconInfo.textContent = 'folder_open';
                        iconInfo.classList.add('animate-icon-fade');
                        setTimeout(() => iconInfo.classList.remove('animate-icon-fade'), 300);
                    }
                }
            });

            const addSubBtn = row.querySelector('.add-sub-btn');
            addSubBtn.addEventListener('click', async (e) => {
                e.stopPropagation();
                const subName = await showPrompt('Crear Subcategoría', `Nueva subcategoría para <b>"${cat.name}"</b>:`, '');
                if (subName) {
                    await handleAddSubcategory(cat.name, subName);
                    // Open the accordion to show the new item
                    subList.classList.remove('max-h-0', 'opacity-0');
                    subList.classList.add('max-h-[500px]', 'opacity-100');
                    const arrow = row.querySelector('.arrow-icon');
                    if (arrow) arrow.classList.add('rotate-180');
                }
            });

            const editCatBtn = row.querySelector('.edit-cat-btn');
            editCatBtn.addEventListener('click', async (e) => {
                e.stopPropagation();
                const newName = await showPrompt('Editar Categoría', `Renombrar categoría <b>${cat.name}</b> a:`, cat.name);
                if (newName === null) {
                    // Cancelled silently
                } else if (newName && newName !== cat.name) {
                    handleRenameCategory(cat.name, newName);
                }
            });

            const deleteCatBtn = row.querySelector('.delete-cat-btn');
            deleteCatBtn.addEventListener('click', async (e) => {
                e.stopPropagation();
                const confirmed = await showConfirm('Eliminar Categoría', `¿Estás seguro que deseas eliminar la categoría <b>${cat.name}</b> y todo su contenido?`, false);
                if (confirmed) {
                    handleDeleteCategory(cat.name);
                }
                // Removed toast for cancel
            });

            itemHTML.appendChild(row);

            // Subcategories (Collapsible) - subList is already created above

            if (cat.subcategories.length > 0) {
                cat.subcategories.forEach(sub => {
                    const subItem = document.createElement('div');
                    subItem.className = 'flex items-center justify-between p-3 border-t border-border-color/50 dark:border-slate-700 hover:bg-hover-state dark:hover:bg-slate-700 transition-colors group/sub';
                    subItem.innerHTML = `
                        <div class="flex items-center gap-3">
                            <span class="material-symbols-outlined icon-filled text-text-muted text-[16px]">label</span>
                            <span class="text-sm text-text-main">${sub.name}</span>
                        </div>
                        <div class="flex items-center gap-1 opacity-0 group-hover/sub:opacity-100 transition-opacity">
                             <button class="edit-sub-btn p-1.5 text-text-muted hover:text-blue-400 transition-colors" title="Editar Subcategoría">
                                <span class="material-symbols-outlined text-[16px]">edit</span>
                             </button>
                             <button class="delete-sub-btn p-1.5 text-text-muted hover:text-red-400 transition-colors" title="Eliminar Subcategoría">
                                <span class="material-symbols-outlined text-[16px]">delete</span>
                             </button>
                        </div>
                    `;
                    // Edit Loop Event
                    const editSubBtn = subItem.querySelector('.edit-sub-btn');
                    editSubBtn.addEventListener('click', async (e) => {
                        e.stopPropagation();
                        const newName = await showPrompt('Editar Subcategoría', `Renombrar <b>${sub.name}</b> a:`, sub.name);
                        if (newName === null) {
                            // Cancelled silently
                        } else if (newName && newName !== sub.name) {
                            handleRenameSubcategory(cat.name, sub.name, newName);
                        }
                    });

                    // Delete Loop Event
                    const deleteSubBtn = subItem.querySelector('.delete-sub-btn');
                    deleteSubBtn.addEventListener('click', async (e) => {
                        e.stopPropagation();
                        const confirmed = await showConfirm('Eliminar Subcategoría', `¿Estás seguro que deseas eliminar <b>${sub.name}</b>?`, false);
                        if (confirmed) {
                            handleDeleteSubcategory(cat.name, sub.name);
                        }
                        // Removed toast for cancel
                    });

                    subList.appendChild(subItem);
                });
            } else {
                subList.innerHTML = `<div class="p-3 text-xs text-text-muted italic">Sin subcategorías</div>`;
            }

            itemHTML.appendChild(subList);
            manageCategoriesListAPI.appendChild(itemHTML);
        });
    }

    async function handleAddSubcategory(parentId, subName) {
        try {
            const res = await fetch(`${API_URL}/subcategories`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ parent: parentId, name: subName })
            });
            if (res.ok) {
                showToast(`Subcategoría <b>${subName}</b> creada exitosamente`, 'success');
                fetchCategories();
            } else {
                const err = await res.json();
                showToast(err.error, 'error');
            }
        } catch (e) {
            console.error(e);
            showToast('Error de conexión', 'error');
        }
    }

    async function handleRenameSubcategory(parentName, oldName, newName) {
        try {
            const res = await fetch(`${API_URL}/subcategories`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ parent: parentName, oldName, newName })
            });
            if (res.ok) {
                showToast('Subcategoría renombrada', 'success');
                fetchCategories();
            } else {
                const err = await res.json();
                showToast(err.error, 'error');
            }
        } catch (e) {
            console.error(e);
            showToast('Error de conexión', 'error');
        }
    }

    async function handleDeleteSubcategory(parentName, subName) {
        try {
            const res = await fetch(`${API_URL}/subcategories`, {
                method: 'DELETE',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ parent: parentName, name: subName })
            });
            if (res.ok) {
                showToast('Subcategoría eliminada', 'success');
                fetchCategories();
            } else {
                const err = await res.json();
                showToast(err.error, 'error');
            }
        } catch (e) {
            console.error(e);
            showToast('Error de conexión', 'error');
        }
    }

    // --- Add Category Logic ---
    const addCatBtn = document.getElementById('add-category-btn');
    const newCatInput = document.getElementById('new-category-name');

    if (addCatBtn && newCatInput) {
        addCatBtn.addEventListener('click', async () => {
            const name = newCatInput.value.trim();
            if (name) {
                try {
                    const res = await fetch(`${API_URL}/categories`, {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ name })
                    });
                    if (res.ok) {
                        showToast(`Categoría <b>${name}</b> creada exitosamente`, 'success');
                        newCatInput.value = '';
                        // Refresh categories
                        fetchCategories();
                    } else {
                        const data = await res.json();
                        showToast(data.error, 'error');
                    }
                } catch (error) {
                    console.error('Error creating category:', error);
                    showToast('Error al conectar con el servidor', 'error');
                }
            }
        });
    }



    // --- TIPS FETCHING & RENDERING ---
    const tipsGrid = document.getElementById('tips-grid');
    let allTipsData = [];

    function filterTipsByCategory(category, subcategory = null) {
        if (!allTipsData) return;

        const filtered = allTipsData.filter(tip => {
            if (subcategory) {
                return tip.category === category && tip.subcategory === subcategory;
            }
            return tip.category === category;
        });

        currentTipsDataset = filtered;
        currentPage = 1;
        renderTips();
    }

    async function fetchTips(query = '') {
        if (!tipsGrid) return;

        try {
            const url = query ? `${API_URL}/tips?q=${encodeURIComponent(query)}` : `${API_URL}/tips`;
            const res = await fetch(url);
            if (!res.ok) throw new Error('Failed to fetch tips');

            allTipsData = await res.json();

            // If we have active category filter and no search query, re-apply it
            if (!query && activeCategory) {
                filterTipsByCategory(activeCategory, activeSubcategory);
            } else {
                currentTipsDataset = allTipsData;
                currentPage = 1;
                renderTips();
            }

            // Update total tips count only when fetching all tips (not searching)
            if (!query) {
                totalTipsCount = allTipsData.length;
            }

            updateDashboardStats();

        } catch (error) {
            console.error(error);
            tipsGrid.innerHTML = `
                <div class="col-span-full flex flex-col items-center justify-center p-12 text-text-muted">
                    <span class="material-symbols-outlined text-4xl text-red-400">error</span>
                    <p class="mt-2 text-sm">Error al cargar los tips.</p>
                </div>
            `;
        }
    }

    function renderTips() { // Removed argument, uses global currentTipsDataset
        if (!tipsGrid) return;
        tipsGrid.innerHTML = '';

        const tips = currentTipsDataset;

        if (tips.length === 0) {
            tipsGrid.innerHTML = `
                <div class="col-span-full flex flex-col items-center justify-center p-12 text-text-muted opacity-60">
                    <span class="material-symbols-outlined text-6xl mb-4">search_off</span>
                    <p class="text-lg font-medium">No se encontraron tips</p>
                    <p class="text-sm">Prueba con otra búsqueda o añade un nuevo tip.</p>
                </div>
            `;
            renderPagination(0); // Clear pagination
            return;
        }

        // Pagination Logic
        const start = (currentPage - 1) * itemsPerPage;
        const end = start + itemsPerPage;
        const paginatedTips = tips.slice(start, end);

        paginatedTips.forEach(tip => {
            const card = document.createElement('div');
            card.className = 'bg-surface dark:bg-slate-800 rounded-lg shadow-sm hover:shadow-lg border border-border-color dark:border-slate-700 transition-all duration-300 group cursor-pointer animate-fade-in overflow-hidden hover:border-primary/40';

            card.innerHTML = `
                <!-- Card Content -->
                <div class="p-4 flex flex-col gap-3 h-full">
                    <!-- Header: Category Badge -->
                    <div class="flex items-center justify-between">
                        <div class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-primary text-white shadow-sm">
                            <span class="material-symbols-outlined icon-filled text-[14px]">folder</span>
                            <span class="text-xs font-bold uppercase tracking-wide">${tip.category}</span>
                        </div>
                    </div>

                    <!-- Title -->
                    <h3 class="text-base font-bold text-text-main leading-tight transition-colors line-clamp-2">
                        ${escapeHTML(tip.title)}
                    </h3>

                    <!-- Description -->
                    <p class="text-sm text-text-muted leading-relaxed line-clamp-2 min-h-[2.5rem]">
                        ${escapeHTML(tip.description)}
                    </p>

                    <!-- Metadata Row -->
                    <div class="flex items-center gap-3 pt-3 border-t border-border-color/30 mt-auto">
                        ${tip.subcategory ? `
                        <div class="flex items-center gap-1 text-text-muted">
                            <span class="material-symbols-outlined icon-filled text-[16px]">label</span>
                            <span class="text-xs font-medium">${tip.subcategory}</span>
                        </div>
                        ` : ''}
                        <div class="flex items-center gap-1 text-text-muted ${tip.subcategory ? '' : 'ml-0'}">
                            <span class="material-symbols-outlined icon-filled text-[16px]">calendar_today</span>
                            <span class="text-xs">${tip.date}</span>
                        </div>
                        <div class="ml-auto">
                            <div class="flex items-center gap-1 text-primary group-hover:gap-2 transition-all">
                                <span class="text-xs font-semibold">Ver más</span>
                                <span class="material-symbols-outlined text-[16px]">arrow_forward</span>
                            </div>
                        </div>
                    </div>
                </div>
            `;

            // Add click event to open view modal
            card.addEventListener('click', () => openViewTipModal(tip));

            tipsGrid.appendChild(card);
        });

        renderPagination(tips.length);
    }

    function renderPagination(totalItems) {
        const container = document.getElementById('pagination-container');
        if (!container) return;
        container.innerHTML = '';

        const totalPages = Math.ceil(totalItems / itemsPerPage);

        if (totalPages <= 1) return;

        // Previous Button
        const prevBtn = document.createElement('button');
        prevBtn.className = `p-2 rounded-lg border border-border-color dark:border-slate-700 bg-surface dark:bg-slate-800 text-text-muted hover:text-primary transition-colors ${currentPage === 1 ? 'opacity-50 cursor-not-allowed' : 'hover:bg-hover-state'}`;
        prevBtn.disabled = currentPage === 1;
        prevBtn.innerHTML = '<span class="material-symbols-outlined">chevron_left</span>';
        prevBtn.onclick = () => {
            if (currentPage > 1) {
                currentPage--;
                renderTips();
                window.scrollTo({ top: 0, behavior: 'smooth' });
            }
        };
        container.appendChild(prevBtn);

        // Page Numbers
        // Logic to show limited pages if many (e.g. 1 2 3 ... 10)
        // For simplicity, let's show all if < 7, else show start, end, and current neighborhood

        const maxVisibleButtons = 5;
        let startPage = Math.max(1, currentPage - Math.floor(maxVisibleButtons / 2));
        let endPage = Math.min(totalPages, startPage + maxVisibleButtons - 1);

        if (endPage - startPage + 1 < maxVisibleButtons) {
            startPage = Math.max(1, endPage - maxVisibleButtons + 1);
        }

        if (startPage > 1) {
            const firstBtn = createPageButton(1);
            container.appendChild(firstBtn);
            if (startPage > 2) {
                const dots = document.createElement('span');
                dots.className = 'text-text-muted px-2';
                dots.textContent = '...';
                container.appendChild(dots);
            }
        }

        for (let i = startPage; i <= endPage; i++) {
            container.appendChild(createPageButton(i));
        }

        if (endPage < totalPages) {
            if (endPage < totalPages - 1) {
                const dots = document.createElement('span');
                dots.className = 'text-text-muted px-2';
                dots.textContent = '...';
                container.appendChild(dots);
            }
            const lastBtn = createPageButton(totalPages);
            container.appendChild(lastBtn);
        }

        // Next Button
        const nextBtn = document.createElement('button');
        nextBtn.className = `p-2 rounded-lg border border-border-color dark:border-slate-700 bg-surface dark:bg-slate-800 text-text-muted hover:text-primary transition-colors ${currentPage === totalPages ? 'opacity-50 cursor-not-allowed' : 'hover:bg-hover-state'}`;
        nextBtn.disabled = currentPage === totalPages;
        nextBtn.innerHTML = '<span class="material-symbols-outlined">chevron_right</span>';
        nextBtn.onclick = () => {
            if (currentPage < totalPages) {
                currentPage++;
                renderTips();
                window.scrollTo({ top: 0, behavior: 'smooth' });
            }
        };
        container.appendChild(nextBtn);
    }

    function createPageButton(page) {
        const btn = document.createElement('button');
        const isActive = page === currentPage;
        btn.className = `min-w-[40px] h-[40px] px-3 rounded-lg border text-sm font-medium transition-all duration-200 ${isActive
            ? 'bg-primary border-primary text-white shadow-md'
            : 'bg-surface dark:bg-slate-800 border-border-color dark:border-slate-700 text-text-muted hover:text-text-main hover:bg-hover-state hover:border-primary/50'}`;
        btn.textContent = page;
        btn.onclick = () => {
            if (currentPage !== page) {
                currentPage = page;
                renderTips();
                window.scrollTo({ top: 0, behavior: 'smooth' });
            }
        };
        return btn;
    }

    // Connect Search
    if (searchInput) {
        let debounceTimer;
        searchInput.addEventListener('input', (e) => {
            clearTimeout(debounceTimer);
            debounceTimer = setTimeout(() => {
                fetchTips(e.target.value);
            }, 300);
        });

        // Also update clear btn logic to fetch all
        if (clearSearchBtn) {
            clearSearchBtn.addEventListener('click', () => {
                // ... existing clear logic ...
                fetchTips('');
            });
        }
    }

    async function handleRenameCategory(oldName, newName) {
        try {
            const res = await fetch(`${API_URL}/categories`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ oldName, newName })
            });
            if (res.ok) {
                showToast('Categoría renombrada', 'success');
                fetchCategories();
            } else {
                const err = await res.json();
                showToast(err.error, 'error');
            }
        } catch (e) {
            console.error(e);
            showToast('Error de conexión', 'error');
        }
    }

    async function handleDeleteCategory(name) {
        try {
            const res = await fetch(`${API_URL}/categories`, {
                method: 'DELETE',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ name })
            });
            if (res.ok) {
                showToast('Categoría eliminada', 'success');
                fetchCategories();
            } else {
                const err = await res.json();
                showToast(err.error, 'error');
            }
        } catch (e) {
            console.error(e);
            showToast('Error de conexión', 'error');
        }
    }

    // --- Dashboard Stats ---
    function updateDashboardStats() {
        // 1. Total Tips (always show total, not filtered count)
        const totalTipsEl = document.getElementById('stat-total-tips');
        if (totalTipsEl) totalTipsEl.textContent = totalTipsCount.toLocaleString();

        // 2. Total Categories
        const totalCatsEl = document.getElementById('stat-total-cats');
        if (totalCatsEl) totalCatsEl.textContent = categoriesData.length;

        // 3. Most/Least Subcategories
        if (categoriesData.length > 0) {
            let maxSub = null;
            let minSub = null;

            categoriesData.forEach(cat => {
                const count = cat.subcategories ? cat.subcategories.length : 0;
                if (!maxSub || count > (maxSub.subcategories ? maxSub.subcategories.length : 0)) maxSub = cat;
                if (!minSub || count < (minSub.subcategories ? minSub.subcategories.length : 0)) minSub = cat;
            });

            // If all are equal or init, handle carefully
            // Actually the logic above works fine for finding one max/min.

            const mostNameEl = document.getElementById('stat-most-sub-name');
            const mostCountEl = document.getElementById('stat-most-sub-count');
            if (mostNameEl && maxSub) mostNameEl.textContent = maxSub.name;
            if (mostCountEl && maxSub) mostCountEl.textContent = `${maxSub.subcategories ? maxSub.subcategories.length : 0} subs`;

            const leastNameEl = document.getElementById('stat-least-sub-name');
            const leastCountEl = document.getElementById('stat-least-sub-count');
            if (leastNameEl && minSub) leastNameEl.textContent = minSub.name;
            if (leastCountEl && minSub) leastCountEl.textContent = `${minSub.subcategories ? minSub.subcategories.length : 0} subs`;
        } else {
            // Default / Empty state
            const els = ['stat-most-sub-name', 'stat-most-sub-count', 'stat-least-sub-name', 'stat-least-sub-count'];
            els.forEach(id => { const el = document.getElementById(id); if (el) el.textContent = '-'; });
        }
    }

    // --- VIEW TIP MODAL LOGIC ---
    let currentViewingTip = null;

    function openViewTipModal(tip) {
        currentViewingTip = tip;
        const modal = document.getElementById('view-tip-modal');

        // Populate modal with tip data
        document.getElementById('view-tip-title').textContent = tip.title;
        document.getElementById('view-tip-category').textContent = tip.category;
        document.getElementById('view-tip-subcategory').textContent = tip.subcategory || 'N/A';
        document.getElementById('view-tip-date').textContent = tip.date;
        document.getElementById('view-tip-description').textContent = tip.description;

        // Solution
        const solutionSection = document.getElementById('view-tip-solution-section');
        const solutionContainer = document.getElementById('view-tip-solution');
        if (tip.solution && tip.solution.trim() !== '') {
            solutionSection.classList.remove('hidden');
            solutionContainer.textContent = tip.solution;
        } else {
            solutionSection.classList.add('hidden');
        }

        // Show/hide subcategory badge
        const subcatBadge = document.getElementById('view-tip-subcategory-badge');
        if (tip.subcategory) {
            subcatBadge.classList.remove('hidden');
        } else {
            subcatBadge.classList.add('hidden');
        }

        // Resources
        const resourcesSection = document.getElementById('view-tip-resources-section');
        const resourcesContainer = document.getElementById('view-tip-resources');
        if (tip.resources && tip.resources.length > 0) {
            resourcesSection.classList.remove('hidden');
            resourcesContainer.innerHTML = '';
            tip.resources.forEach(resource => {
                const resourceItem = document.createElement('a');
                resourceItem.href = `http://localhost:3000${resource}`;
                resourceItem.target = '_blank';
                resourceItem.className = 'flex items-center gap-2 p-3 bg-background/50 dark:bg-slate-700/50 rounded-lg border border-border-color dark:border-slate-600 hover:border-primary/50 transition-colors group';
                resourceItem.innerHTML = `
                    <span class="material-symbols-outlined text-primary text-[20px]">description</span>
                    <span class="text-sm text-text-main truncate flex-1">${resource.split('/').pop()}</span>
                    <span class="material-symbols-outlined text-text-muted group-hover:text-primary text-[18px]">open_in_new</span>
                `;
                resourcesContainer.appendChild(resourceItem);
            });
        } else {
            resourcesSection.classList.add('hidden');
        }

        // External Links
        const linksSection = document.getElementById('view-tip-links-section');
        const linksContainer = document.getElementById('view-tip-links');
        if (tip.externalLinks && tip.externalLinks.length > 0) {
            linksSection.classList.remove('hidden');
            linksContainer.innerHTML = '';
            tip.externalLinks.forEach(link => {
                const linkItem = document.createElement('a');
                linkItem.href = link.url;
                linkItem.target = '_blank';
                linkItem.className = 'flex items-center justify-between p-3 bg-background/50 dark:bg-slate-700/50 rounded-lg border border-border-color dark:border-slate-600 hover:border-primary/50 transition-colors group';
                linkItem.innerHTML = `
                    <div class="flex flex-col min-w-0">
                        <span class="text-sm font-medium text-text-main">${link.title || 'Enlace'}</span>
                        <span class="text-xs text-text-muted truncate">${link.url}</span>
                    </div>
                    <span class="material-symbols-outlined text-text-muted group-hover:text-primary text-[18px] flex-shrink-0">open_in_new</span>
                `;
                linksContainer.appendChild(linkItem);
            });
        } else {
            linksSection.classList.add('hidden');
        }

        modal.classList.remove('hidden');
    }

    // View modal action buttons
    const viewTipEditBtn = document.getElementById('view-tip-edit-btn');
    const viewTipDeleteBtn = document.getElementById('view-tip-delete-btn');

    if (viewTipEditBtn) {
        viewTipEditBtn.addEventListener('click', () => {
            if (currentViewingTip) {
                // Populate the add/edit modal with current tip data
                document.getElementById('tip-id').value = currentViewingTip.id;
                document.getElementById('tip-name').value = currentViewingTip.title;
                document.getElementById('tip-description').value = currentViewingTip.description;
                document.getElementById('tip-solution').value = currentViewingTip.solution || '';
                document.getElementById('add-tip-modal-title').textContent = 'Editar Tip';
                submitTipBtn.textContent = 'Actualizar';

                // Populate category dropdown
                populateCategoryDropdown();

                // Set category
                catInput.value = currentViewingTip.category;
                catText.textContent = currentViewingTip.category;
                catText.className = 'truncate block text-text-main font-medium';

                // Populate and set subcategory
                if (currentViewingTip.category) {
                    populateSubcategoryDropdown(currentViewingTip.category);
                    if (currentViewingTip.subcategory) {
                        subInput.value = currentViewingTip.subcategory;
                        subText.textContent = currentViewingTip.subcategory;
                        subText.className = 'truncate block text-text-main font-medium';
                    }
                }

                // Reset files (existing files from server are not editable, only new ones can be added)
                tipFiles = [];
                existingFilesToDelete = [];
                renderTipFiles();

                // Render existing resources with delete option
                const existingContainer = document.getElementById('existing-files-list');
                if (existingContainer) {
                    existingContainer.innerHTML = '';
                    if (currentViewingTip.resources && currentViewingTip.resources.length > 0) {
                        existingContainer.classList.remove('hidden');
                        currentViewingTip.resources.forEach(resPath => {
                            // Extract filename from path (e.g., /uploads/folder/file.pdf -> file.pdf)
                            const fileName = resPath.split('/').pop();

                            const item = document.createElement('div');
                            // Match style of new files (renderTipFiles)
                            item.className = 'flex items-center justify-between p-2 bg-background/50 dark:bg-slate-700/50 rounded-md text-sm border border-border-color dark:border-slate-600 animate-fade-in';
                            item.innerHTML = `
                                <div class="flex items-center gap-2 truncate">
                                    <span class="material-symbols-outlined text-primary text-[18px]">description</span>
                                    <span class="truncate text-text-main">${decodeURIComponent(fileName)}</span>
                                </div>
                                <button type="button" class="text-text-muted hover:text-red-400 transition-colors" title="Eliminar archivo">
                                    <span class="material-symbols-outlined text-[18px]">close</span>
                                </button>
                            `;

                            item.querySelector('button').onclick = () => {
                                // Add to delete list
                                // Use the original path from server (relative URL) to identify the file
                                existingFilesToDelete.push(resPath);
                                // Remove visually
                                item.remove();
                                if (existingContainer.children.length === 0) {
                                    existingContainer.classList.add('hidden');
                                }
                            };

                            existingContainer.appendChild(item);
                        });
                    } else {
                        existingContainer.classList.add('hidden');
                    }
                }

                // Populate existing links
                tipLinks = currentViewingTip.externalLinks ? [...currentViewingTip.externalLinks] : [];
                renderTipLinks();

                // Set higher z-index to appear above view modal
                addTipModal.style.zIndex = '60';

                // Open edit modal
                addTipModal.classList.remove('hidden');
                isEditMode = true;
            }
        });
    }

    if (viewTipDeleteBtn) {
        viewTipDeleteBtn.addEventListener('click', async () => {
            if (currentViewingTip) {
                const confirmed = await showConfirm(
                    'Eliminar Tip',
                    `¿Estás seguro que deseas eliminar el tip <b>"${currentViewingTip.title}"</b>?<br><br>Esta acción no se puede deshacer.`,
                    false
                );
                if (confirmed) {
                    await handleDeleteTip(currentViewingTip.id);
                    document.getElementById('view-tip-modal').classList.add('hidden');
                }
            }
        });
    }

    // --- DELETE TIP LOGIC ---
    async function handleDeleteTip(tipId) {
        try {
            const res = await fetch(`${API_URL}/tips/${encodeURIComponent(tipId)}`, {
                method: 'DELETE'
            });

            if (res.ok) {
                showToast('Tip eliminado exitosamente', 'success');
                fetchTips();
            } else {
                const err = await res.json();
                showToast(err.error || 'Error al eliminar el tip', 'error');
            }
        } catch (err) {
            console.error(err);
            showToast('Error de conexión', 'error');
        }
    }


    // Add escape key handler for modals
    document.addEventListener('keydown', (e) => {
        if (e.key !== 'Escape') return;

        const viewTipModal = document.getElementById('view-tip-modal');

        if (viewTipModal && !viewTipModal.classList.contains('hidden')) {
            viewTipModal.classList.add('hidden');
            return;
        }
    });

    // Initial Fetch
    fetchCategories();
    fetchTips();
});
