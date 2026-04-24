const express = require('express');
const cors = require('cors');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = 3000;
const DATA_DIR = path.join(__dirname, 'assets', 'data');

// Middleware
app.use(cors());
app.use(express.json());

// Ensure Data directory exists
if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR);
    console.log('Created Data directory at:', DATA_DIR);
}

// Helper to get directories
const getDirectories = source =>
    fs.readdirSync(source, { withFileTypes: true })
        .filter(dirent => dirent.isDirectory())
        .map(dirent => dirent.name);

// Helper for security to prevent directory traversal
const isSafePath = (fullPath) => {
    return path.resolve(fullPath).startsWith(path.resolve(DATA_DIR));
};

// Helper to cleanup multer files on error
const cleanupFiles = (files) => {
    if (files) files.forEach(f => {
        if (fs.existsSync(f.path)) fs.unlinkSync(f.path);
    });
};

// GET /api/categories - Scan the file system for categories and subcategories
app.get('/api/categories', (req, res) => {
    try {
        const categories = [];
        const mainCats = getDirectories(DATA_DIR);

        mainCats.forEach(catName => {
            const catPath = path.join(DATA_DIR, catName);
            const subCats = getDirectories(catPath);

            // Map subcategories
            const subcategories = subCats.map(subName => {
                const subPath = path.join(catPath, subName);
                let count = 0;
                if (fs.existsSync(subPath)) {
                    count = fs.readdirSync(subPath).filter(f => f.endsWith('.md')).length;
                }
                return {
                    id: subName, // Use name as ID for filesystem simplicity
                    name: subName,
                    count: count
                };
            });

            categories.push({
                id: catName,
                name: catName,
                subcategories: subcategories,
                expanded: false
            });
        });

        res.json(categories);
    } catch (error) {
        console.error('Error reading categories:', error);
        res.status(500).json({ error: 'Error al leer las categorías' });
    }
});

// POST /api/categories - Create a new main category (folder)
app.post('/api/categories', (req, res) => {
    try {
        const { name } = req.body;
        if (!name) return res.status(400).json({ error: 'El nombre es obligatorio' });

        const dirPath = path.join(DATA_DIR, name);
        if (!isSafePath(dirPath)) return res.status(403).json({ error: 'Ruta no válida' });
        if (fs.existsSync(dirPath)) {
            return res.status(400).json({ error: 'La categoría ya existe' });
        }

        fs.mkdirSync(dirPath);
        res.json({ message: 'Category created', name });
    } catch (error) {
        console.error('Error creating category:', error);
        res.status(500).json({ error: 'Error al crear la categoría' });
    }
});

// PUT /api/categories - Rename a category
app.put('/api/categories', (req, res) => {
    try {
        const { oldName, newName } = req.body;
        if (!oldName || !newName) return res.status(400).json({ error: 'El nombre anterior y el nuevo son obligatorios' });

        const oldPath = path.join(DATA_DIR, oldName);
        const newPath = path.join(DATA_DIR, newName);

        if (!isSafePath(oldPath) || !isSafePath(newPath)) return res.status(403).json({ error: 'Ruta no válida' });

        if (!fs.existsSync(oldPath)) {
            return res.status(404).json({ error: 'Categoría no encontrada' });
        }

        if (fs.existsSync(newPath) && oldName.toLowerCase() !== newName.toLowerCase()) {
            return res.status(400).json({ error: 'El nuevo nombre ya existe' });
        }

        fs.renameSync(oldPath, newPath);
        res.json({ message: 'Category renamed', oldName, newName });
    } catch (error) {
        console.error('Error renaming category:', error);
        res.status(500).json({ error: 'Error al renombrar la categoría' });
    }
});

// DELETE /api/categories - Delete a category
app.delete('/api/categories', (req, res) => {
    try {
        const { name } = req.body;
        if (!name) return res.status(400).json({ error: 'El nombre es obligatorio' });

        const dirPath = path.join(DATA_DIR, name);

        if (!isSafePath(dirPath)) return res.status(403).json({ error: 'Ruta no válida' });

        if (!fs.existsSync(dirPath)) {
            return res.status(404).json({ error: 'Categoría no encontrada' });
        }

        fs.rmSync(dirPath, { recursive: true, force: true });
        res.json({ message: 'Category deleted', name });
    } catch (error) {
        console.error('Error deleting category:', error);
        res.status(500).json({ error: 'Error al eliminar la categoría' });
    }
});

// POST /api/subcategories - Create a new subcategory (folder inside parent)
app.post('/api/subcategories', (req, res) => {
    try {
        const { parent, name } = req.body;
        if (!parent || !name) return res.status(400).json({ error: 'La categoría principal y el nombre son obligatorios' });

        const parentPath = path.join(DATA_DIR, parent);
        const subPath = path.join(parentPath, name);
        if (!isSafePath(subPath)) return res.status(403).json({ error: 'Ruta no válida' });
        
        if (!fs.existsSync(parentPath)) {
            return res.status(404).json({ error: 'Categoría principal no encontrada' });
        }

        if (fs.existsSync(subPath)) {
            return res.status(400).json({ error: 'La subcategoría ya existe' });
        }

        fs.mkdirSync(subPath);
        res.json({ message: 'Subcategory created', parent, name });
    } catch (error) {
        console.error('Error creating subcategory:', error);
        res.status(500).json({ error: 'Error al crear la subcategoría' });
    }
});

// PUT /api/subcategories - Rename a subcategory
app.put('/api/subcategories', (req, res) => {
    try {
        const { parent, oldName, newName } = req.body;
        if (!parent || !oldName || !newName) return res.status(400).json({ error: 'La categoría principal, el nombre anterior y el nuevo son obligatorios' });

        const parentPath = path.join(DATA_DIR, parent);
        const oldPath = path.join(parentPath, oldName);
        const newPath = path.join(parentPath, newName);

        if (!isSafePath(oldPath) || !isSafePath(newPath)) return res.status(403).json({ error: 'Ruta no válida' });

        if (!fs.existsSync(oldPath)) {
            return res.status(404).json({ error: 'Subcategoría no encontrada' });
        }

        if (fs.existsSync(newPath) && oldName.toLowerCase() !== newName.toLowerCase()) {
            return res.status(400).json({ error: 'El nuevo nombre ya existe' });
        }

        fs.renameSync(oldPath, newPath);
        res.json({ message: 'Subcategory renamed', parent, oldName, newName });
    } catch (error) {
        console.error('Error renaming subcategory:', error);
        res.status(500).json({ error: 'Error al renombrar la subcategoría' });
    }
});

// DELETE /api/subcategories -// DELETE /api/subcategories
app.delete('/api/subcategories', (req, res) => {
    try {
        const { parent, name } = req.body;
        if (!parent || !name) return res.status(400).json({ error: 'Categoría padre y nombre son obligatorios' });

        const subPath = path.join(DATA_DIR, parent, name);
        if (!isSafePath(subPath)) return res.status(403).json({ error: 'Ruta no válida' });
        if (!fs.existsSync(subPath)) {
            return res.status(404).json({ error: 'Subcategoría no encontrada' });
        }

        fs.rmSync(subPath, { recursive: true, force: true });
        res.json({ message: 'Subcategory deleted', parent, name });
    } catch (error) {
        console.error('Error deleting subcategory:', error);
        res.status(500).json({ error: 'Error al eliminar la subcategoría' });
    }
});

// --- TIPS MANAGEMENT ---
const multer = require('multer');
const upload = multer({ dest: 'temp_uploads/' });

// POST /api/tips - Create a new tip with optional resources
app.post('/api/tips', upload.array('resources'), (req, res) => {
    try {
        const { category, subcategory, title, description, solution, externalLinks } = req.body;
        const files = req.files || [];

        if (!category || !subcategory || !title || !description) {
            cleanupFiles(files);
            return res.status(400).json({ error: 'Faltan campos obligatorios' });
        }

        // Paths
        const catPath = path.join(DATA_DIR, category);
        const subPath = path.join(catPath, subcategory);

        if (!isSafePath(subPath)) {
            cleanupFiles(files);
            return res.status(403).json({ error: 'Ruta no válida' });
        }

        // Verify folders exist
        if (!fs.existsSync(subPath)) {
            return res.status(404).json({ error: 'La categoría o subcategoría no existe' });
        }

        // Sanitize title for filename
        const safeTitle = title.replace(/[^a-z0-9áéíóúñü \-_]/gim, '').trim();
        const filename = `${safeTitle}.md`;
        const filePath = path.join(subPath, filename);

        if (fs.existsSync(filePath)) {
            return res.status(400).json({ error: 'Ya existe un tip con ese nombre en esta subcategoría' });
        }

        // Construct Markdown Content
        const date = new Date().toLocaleDateString('es-ES');
        let mdContent = `# ${title}\n\n`;
        mdContent += `**Fecha:** ${date}\n`;
        mdContent += `**Categoría:** ${category} > ${subcategory}\n\n`;
        mdContent += `## Descripción\n${description}\n\n`;

        // Add Solution section if provided
        if (solution && solution.trim() !== '') {
            mdContent += `## Solución\n${solution}\n\n`;
        }

        // Parse External Links (JSON string expected)
        let links = [];
        try {
            if (externalLinks) links = JSON.parse(externalLinks);
        } catch (e) {
            console.error("Error parsing links", e);
        }

        if (links.length > 0) {
            mdContent += `## Enlaces Externos\n`;
            links.forEach(link => {
                mdContent += `- [${link.title || link.url}](${link.url})\n`;
            });
            mdContent += `\n`;
        }

        // Handle Resources
        if (files.length > 0) {
            mdContent += `## Recursos\n`;

            // Create assets folder: Data/Category/Subcategory/assets/TipName/
            // Note: Using a shared 'assets' folder helps keep the subcategory folder clean of subfolders per tip? 
            // Or 'Title_files'. Let's use 'assets/<Title>' pattern for organization.
            const assetsBaseDir = path.join(subPath, 'assets');
            if (!fs.existsSync(assetsBaseDir)) fs.mkdirSync(assetsBaseDir);

            const tipAssetsDir = path.join(assetsBaseDir, safeTitle);
            if (!fs.existsSync(tipAssetsDir)) fs.mkdirSync(tipAssetsDir);

            files.forEach(file => {
                const targetPath = path.join(tipAssetsDir, file.originalname);
                fs.copyFileSync(file.path, targetPath); // Move from temp to target
                fs.unlinkSync(file.path);

                // Add relative link to MD using relative path
                // From the MD file (in subPath), the asset is in ./assets/Title/file
                mdContent += `- [Descargar ${file.originalname}](./assets/${safeTitle}/${file.originalname})\n`;
            });
            mdContent += `\n`;
        } else {
            // Just incase we have temp files but they weren't used (unlikely with upload.array), ensure cleanup?
            // multer auto cleans? No, checking docs... simple use of 'dest' leaves files. 
            // Ideally we should delete them if we error out, but for this MVP let's assume success path mostly.
        }

        // Write MD File
        fs.writeFileSync(filePath, mdContent, 'utf8');

        res.json({ message: 'Tip guardado exitosamente', path: filePath });

    } catch (error) {
        console.error('Error saving tip:', error);
        cleanupFiles(req.files);
        res.status(500).json({ error: 'Error interno al guardar el tip' });
    }
});

// GET /api/tips - Retrieve all tips (recursive scan)
app.get('/api/tips', (req, res) => {
    try {
        const { q } = req.query; // Search query
        const allTips = [];

        // Helper recursive function to walk directory
        const walkSync = (dir, filelist = []) => {
            const files = fs.readdirSync(dir);
            files.forEach(file => {
                const filepath = path.join(dir, file);
                const stat = fs.statSync(filepath);
                if (stat.isDirectory()) {
                    if (file !== 'assets') { // Skip assets folder
                        filelist = walkSync(filepath, filelist);
                    }
                } else {
                    if (file.endsWith('.md')) {
                        filelist.push(filepath);
                    }
                }
            });
            return filelist;
        };

        const mdFiles = walkSync(DATA_DIR);

        mdFiles.forEach(filePath => {
            const content = fs.readFileSync(filePath, 'utf8');

            // Simple Parsing
            const lines = content.split('\n');
            const titleLine = lines.find(l => l.startsWith('# '));
            const dateLine = lines.find(l => l.includes('**Fecha:**'));
            const catLine = lines.find(l => l.includes('**Categoría:**'));

            // Helper regex for section headers
            const headerRegex = /[\r\n]+## /;

            // Extract Description: text between ## Descripción and next ## or end
            const descStart = content.indexOf('## Descripción');
            let description = '';
            if (descStart !== -1) {
                const descContent = content.substring(descStart + 14); // 14 is len of ## Descripción
                const nextHeader = descContent.search(headerRegex);
                description = (nextHeader !== -1 ? descContent.substring(0, nextHeader) : descContent).trim();
            }

            // Extract Solution: text between ## Solución and next ## or end
            const solutionStart = content.indexOf('## Solución');
            let solution = '';
            if (solutionStart !== -1) {
                const solutionContent = content.substring(solutionStart + '## Solución'.length);
                const nextHeader = solutionContent.search(headerRegex);
                solution = (nextHeader !== -1 ? solutionContent.substring(0, nextHeader) : solutionContent).trim();
            }

            // Extract External Links
            const linksStart = content.indexOf('## Enlaces Externos');
            let externalLinks = [];
            if (linksStart !== -1) {
                const linksContent = content.substring(linksStart);
                const nextHeader = linksContent.search(headerRegex);
                const linksSection = nextHeader !== -1 ? linksContent.substring(0, nextHeader) : linksContent;
                const linkMatches = linksSection.matchAll(/- \[([^\]]+)\]\(([^\)]+)\)/g);
                for (const match of linkMatches) {
                    externalLinks.push({ title: match[1], url: match[2] });
                }
            }

            // Extract Resources
            const resourcesStart = content.indexOf('## Recursos');
            let resources = [];
            if (resourcesStart !== -1) {
                const resourcesContent = content.substring(resourcesStart);
                const nextHeader = resourcesContent.search(headerRegex);
                const resourcesSection = nextHeader !== -1 ? resourcesContent.substring(0, nextHeader) : resourcesContent;
                const resourceMatches = resourcesSection.matchAll(/- \[Descargar ([^\]]+)\]\(([^\)]+)\)/g);
                for (const match of resourceMatches) {
                    // Convert relative path to absolute server path
                    const relativePath = match[2];
                    const tipDir = path.dirname(filePath);
                    const absolutePath = path.join(tipDir, relativePath);
                    // Convert to URL path relative to DATA_DIR
                    const urlPath = '/uploads/' + path.relative(DATA_DIR, absolutePath).replace(/\\/g, '/');
                    resources.push(urlPath);
                }
            }

            const title = titleLine ? titleLine.replace('# ', '').trim() : path.basename(filePath, '.md');
            const date = dateLine ? dateLine.split('**Fecha:**')[1].trim() : '';
            const catStr = catLine ? catLine.split('**Categoría:**')[1].trim() : '';
            const [category, subcategory] = catStr.includes(' > ') ? catStr.split(' > ') : [catStr, ''];

            const tip = {
                id: path.relative(DATA_DIR, filePath).replace(/\\/g, '/'), // Unique ID based on path
                title,
                date,
                category,
                subcategory,
                description,
                solution,
                externalLinks,
                resources,
                fullPath: filePath
            };

            // Filter if query exists
            if (q) {
                const query = q.toLowerCase();
                if (
                    tip.title.toLowerCase().includes(query) ||
                    tip.description.toLowerCase().includes(query) ||
                    tip.category.toLowerCase().includes(query) ||
                    tip.subcategory.toLowerCase().includes(query)
                ) {
                    allTips.push(tip);
                }
            } else {
                allTips.push(tip);
            }
        });

        // Sort by date equivalent or created time? For now, reverse order (newest files likely last read? No guaranty).
        // Let's rely on array reverse for now or specific sort if date format is standard dd/mm/yyyy.
        // Simple string sort for now or just return.
        res.json(allTips);

    } catch (error) {
        console.error('Error fetching tips:', error);
        res.status(500).json({ error: 'Error al obtener los tips' });
    }
});

// PUT /api/tips/:id - Update an existing tip
app.put('/api/tips/:id', upload.array('resources'), (req, res) => {
    try {
        const tipId = decodeURIComponent(req.params.id);
        const { category, subcategory, title, description, solution, externalLinks } = req.body;
        const files = req.files || [];

        if (!category || !subcategory || !title || !description) {
            cleanupFiles(files);
            return res.status(400).json({ error: 'Faltan campos obligatorios' });
        }

        // Find the existing tip file
        const oldFilePath = path.join(DATA_DIR, tipId);

        if (!isSafePath(oldFilePath)) {
            cleanupFiles(files);
            return res.status(403).json({ error: 'Ruta no válida' });
        }

        if (!fs.existsSync(oldFilePath)) {
            cleanupFiles(files);
            return res.status(404).json({ error: 'Tip no encontrado' });
        }

        // Read existing content to preserve resources if no new files uploaded
        const oldContent = fs.readFileSync(oldFilePath, 'utf8');

        // New paths
        const newCatPath = path.join(DATA_DIR, category);
        const newSubPath = path.join(newCatPath, subcategory);

        if (!isSafePath(newSubPath)) {
            cleanupFiles(files);
            return res.status(403).json({ error: 'Ruta no válida' });
        }

        // Verify new folders exist
        if (!fs.existsSync(newSubPath)) {
            return res.status(404).json({ error: 'La categoría o subcategoría no existe' });
        }

        // Sanitize title for filename
        const safeTitle = title.replace(/[^a-z0-9áéíóúñü \-_]/gim, '').trim();
        const newFilename = `${safeTitle}.md`;
        const newFilePath = path.join(newSubPath, newFilename);

        // Check if new path is different and if it already exists
        if (oldFilePath !== newFilePath && fs.existsSync(newFilePath)) {
            return res.status(400).json({ error: 'Ya existe un tip con ese nombre en esta subcategoría' });
        }

        // Construct new Markdown Content
        const oldDateLine = oldContent.split('\n').find(l => l.startsWith('**Fecha:**'));
        const date = oldDateLine ? oldDateLine.replace('**Fecha:**', '').trim() : new Date().toLocaleDateString('es-ES');
        let mdContent = `# ${title}\n\n`;
        mdContent += `**Fecha:** ${date}\n`;
        mdContent += `**Categoría:** ${category} > ${subcategory}\n\n`;
        mdContent += `## Descripción\n${description}\n\n`;

        // Add Solution section if provided
        if (solution && solution.trim() !== '') {
            mdContent += `## Solución\n${solution}\n\n`;
        }

        // Parse External Links
        let links = [];
        try {
            if (externalLinks) links = JSON.parse(externalLinks);
        } catch (e) {
            console.error("Error parsing links", e);
        }

        if (links.length > 0) {
            mdContent += `## Enlaces Externos\n`;
            links.forEach(link => {
                mdContent += `- [${link.title || link.url}](${link.url})\n`;
            });
            mdContent += `\n`;
        }

        // Handle Resources - preserve old ones and add new ones
        let allResources = [];

        // Extract old resources if moving to same location
        if (path.dirname(oldFilePath) === path.dirname(newFilePath)) {
            const resourcesStart = oldContent.indexOf('## Recursos');
            if (resourcesStart !== -1) {
                const resourcesContent = oldContent.substring(resourcesStart);
                const nextHeader = resourcesContent.search(/\n## /);
                const resourcesSection = nextHeader !== -1 ? resourcesContent.substring(0, nextHeader) : resourcesContent;
                const resourceMatches = resourcesSection.matchAll(/- \[Descargar ([^\]]+)\]\(([^\)]+)\)/g);
                for (const match of resourceMatches) {
                    allResources.push({ name: match[1], path: match[2] });
                }
            }
        }

        // Handle deletions of existing resources
        let filesToDelete = [];
        try {
            if (req.body.filesToDelete) {
                filesToDelete = JSON.parse(req.body.filesToDelete);
            }
        } catch (e) {
            console.error("Error parsing filesToDelete", e);
        }

        if (filesToDelete.length > 0) {
            // Filter out deleted resources from allResources
            allResources = allResources.filter(res => {
                // Construct the frontend URL/path for this resource to compare
                // res.path is like "./assets/TipName/file.pdf"
                // newFilePath is the path of the new .md file
                const absoluteResPath = path.join(path.dirname(newFilePath), res.path);
                const frontendPath = '/uploads/' + path.relative(DATA_DIR, absoluteResPath).replace(/\\/g, '/');

                // If this resource is in the toDelete list, delete file and return false (exclude)
                if (filesToDelete.includes(frontendPath)) {
                    if (fs.existsSync(absoluteResPath)) {
                        try {
                            fs.unlinkSync(absoluteResPath);
                        } catch (err) {
                            console.error(`Failed to delete file: ${absoluteResPath}`, err);
                        }
                    }
                    return false;
                }
                return true;
            });
        }

        // Add new files
        if (files.length > 0) {
            const assetsBaseDir = path.join(newSubPath, 'assets');
            if (!fs.existsSync(assetsBaseDir)) fs.mkdirSync(assetsBaseDir);

            const tipAssetsDir = path.join(assetsBaseDir, safeTitle);
            if (!fs.existsSync(tipAssetsDir)) fs.mkdirSync(tipAssetsDir);

            files.forEach(file => {
                const targetPath = path.join(tipAssetsDir, file.originalname);
                fs.copyFileSync(file.path, targetPath);
                fs.unlinkSync(file.path);
                allResources.push({ name: file.originalname, path: `./assets/${safeTitle}/${file.originalname}` });
            });
        }

        if (allResources.length > 0) {
            mdContent += `## Recursos\n`;
            allResources.forEach(resource => {
                mdContent += `- [Descargar ${resource.name}](${resource.path})\n`;
            });
            mdContent += `\n`;
        }

        // Write new file
        fs.writeFileSync(newFilePath, mdContent, 'utf8');

        // Delete old file if path changed
        if (oldFilePath !== newFilePath) {
            fs.unlinkSync(oldFilePath);
        }

        // Prepare response with full tip object
        // Process resources for frontend URL
        const resourcesForFrontend = allResources.map(r => {
            const absolutePath = path.join(path.dirname(newFilePath), r.path);
            const urlPath = '/uploads/' + path.relative(DATA_DIR, absolutePath).replace(/\\/g, '/');
            return urlPath;
        });

        // Calculate ID (relative path from DATA_DIR)
        const id = path.relative(DATA_DIR, newFilePath).replace(/\\/g, '/');

        const updatedTip = {
            id: id,
            title: title,
            category: category,
            subcategory: subcategory,
            date: date,
            description: description,
            solution: solution || '',
            externalLinks: links,
            resources: resourcesForFrontend
        };

        res.json({ message: 'Tip actualizado exitosamente', tip: updatedTip });

    } catch (error) {
        console.error('Error updating tip:', error);
        cleanupFiles(req.files);
        res.status(500).json({ error: 'Error interno al actualizar el tip' });
    }
});

// DELETE /api/tips/:id - Delete a tip
app.delete('/api/tips/:id', (req, res) => {
    try {
        const tipId = decodeURIComponent(req.params.id);
        const filePath = path.join(DATA_DIR, tipId);

        if (!isSafePath(filePath)) return res.status(403).json({ error: 'Ruta no válida' });

        if (!fs.existsSync(filePath)) {
            return res.status(404).json({ error: 'Tip no encontrado' });
        }

        // Read content to find and delete associated resources
        const content = fs.readFileSync(filePath, 'utf8');
        const resourcesStart = content.indexOf('## Recursos');

        if (resourcesStart !== -1) {
            const resourcesContent = content.substring(resourcesStart);
            const nextHeader = resourcesContent.search(/\n## /);
            const resourcesSection = nextHeader !== -1 ? resourcesContent.substring(0, nextHeader) : resourcesContent;
            const resourceMatches = resourcesSection.matchAll(/- \[Descargar ([^\]]+)\]\(([^\)]+)\)/g);

            for (const match of resourceMatches) {
                const relativePath = match[2];
                const tipDir = path.dirname(filePath);
                const resourcePath = path.join(tipDir, relativePath);

                // Delete the resource file if it exists
                if (fs.existsSync(resourcePath)) {
                    fs.unlinkSync(resourcePath);
                }

                // Try to delete the parent assets folder if empty
                const assetsFolder = path.dirname(resourcePath);
                try {
                    if (fs.existsSync(assetsFolder) && fs.readdirSync(assetsFolder).length === 0) {
                        fs.rmdirSync(assetsFolder);
                    }
                } catch (e) {
                    // Ignore errors when trying to delete folder
                }
            }
        }

        // Delete the markdown file
        fs.unlinkSync(filePath);

        res.json({ message: 'Tip eliminado exitosamente' });

    } catch (error) {
        console.error('Error deleting tip:', error);
        res.status(500).json({ error: 'Error interno al eliminar el tip' });
    }
});

// Serve uploaded files
app.use('/uploads', express.static(DATA_DIR));

// Serve static frontend files (index.html, css, js, logo)
app.use(express.static(__dirname));


app.listen(PORT, () => {
    console.log(`Server running at http://localhost:${PORT}`);
    console.log(`Serving Data from: ${DATA_DIR}`);
});
