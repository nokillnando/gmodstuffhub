@echo off
echo Building Gmod Portfolio from Markdown...
echo Checking Node modules...
if not exist "node_modules\gray-matter" (
    echo Installing dependencies...
    npm install
)
node build.js
echo.
echo ==============================================
echo Build finished! Your data.js file has been 
echo updated with all content from the content/ folder.
echo You can now refresh index.html in your browser.
echo ==============================================
pause
