# TipsRepo

Bitácora de soluciones rápidas

<div align="center">
  <img src="assets/images/logo.png" width="120" alt="TipsRepo Logo">
</div>

<div align="center">
  <img src="https://img.shields.io/badge/license-MIT-green.svg" alt="License">
  <img src="https://img.shields.io/badge/language-JavaScript-yellow.svg" alt="Language">
  <img src="https://img.shields.io/badge/style-TailwindCSS-blue.svg" alt="Style">
</div>

## Acerca del Proyecto

TipsRepo es una base de conocimientos y vitrina de documentación que asiste a modo de bitácora para el usuario. Esta herramienta mantiene un registro de lecciones aprendidas, comandos vitales o guías simplificadas de desarrollo, operando como un almacén propio que agiliza y respalda cualquier actividad técnica diaria de manera permanente, todo bajo una interfaz elegante y minimalista.

## Características Principales

* **Gestión de Tips:** Guarda y organiza tus tips en categorías y subcategorías personalizadas.
* **Búsqueda Dinámica:** Explora tu colección de conocimientos rápidamente mediante palabras clave.
* **Organización Inteligente:** Mantén tus recursos, descripciones y enlaces relacionados en un solo lugar.
* **Modo Oscuro:** Interfaz moderna que se adapta a tus preferencias visuales.
* **Persistencia Local:** Almacenamiento local mediante un servidor Node.js y archivos Markdown para mantener tus datos seguros y portátiles.

## Captura de Pantalla

![Captura de pantalla](assets/images/screenshot.png)

## Tecnologías Utilizadas

* [HTML5](https://developer.mozilla.org/es/docs/Web/HTML)
* [CSS3](https://developer.mozilla.org/es/docs/Web/CSS) - Tailwind CSS
* [JavaScript](https://developer.mozilla.org/es/docs/Web/JavaScript) - ES6+
* [Node.js](https://nodejs.org/) - Express.js para manejo de archivos Markdown

## Estructura del Proyecto

```text
Bitacora/
├── assets/
│   ├── data/
│   │   └── ... (Archivos Markdown de Tips)
│   ├── icons/
│   │   └── logo.ico
│   └── images/
│       └── logo.png
├── src/
│   ├── css/
│   │   └── style.css
│   └── js/
│       ├── config.js
│       └── main.js
├── index.html
├── server.js
├── server.bat
└── README.md
```

## Instalación y Uso

1. Clona el repositorio:
   ```bash
   git clone https://github.com/ricard020/bitacora.git
   ```
2. Instala las dependencias:
   ```bash
   npm install
   ```
3. Inicia el servidor local:
   - **Opción A:** Ejecuta el archivo `server.bat` (solo Windows).
   - **Opción B:** Ejecuta el comando `npm start`.
4. Abre `http://localhost:3000` en tu navegador.

## Autor

- **Ricardo** - [GitHub](https://github.com/ricard020)

## Licencia

Este proyecto se encuentra bajo la Licencia MIT.
