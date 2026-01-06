import { test, expect } from '@playwright/test';

test.describe('Agentic Obsidian Smoke Tests', () => {
  test.beforeEach(async ({ page }) => {
    // Navigate to the app
    await page.goto('http://localhost:3001');
  });

  test('should load the application', async ({ page }) => {
    // Check that the page loads
    await expect(page).toHaveTitle(/Agentic Obsidian/);
  });

  test('should display the app header', async ({ page }) => {
    // Check for the app title
    const title = page.locator('.app-title');
    await expect(title).toBeVisible();
    await expect(title).toHaveText('Agentic Obsidian');
  });

  test('should show knowledge base selector', async ({ page }) => {
    // Check for knowledge base dropdown
    const selector = page.locator('.kb-selector select');
    await expect(selector).toBeVisible();
  });

  test('should show New button', async ({ page }) => {
    // Check for new KB button
    const newButton = page.locator('.kb-selector button');
    await expect(newButton).toBeVisible();
    await expect(newButton).toHaveText('+ New');
  });

  test('should open create knowledge base modal', async ({ page }) => {
    // Click the New button
    await page.locator('.kb-selector button').click();

    // Check that modal appears
    const modal = page.locator('.modal');
    await expect(modal).toBeVisible();

    // Check modal content
    await expect(modal.locator('h3')).toHaveText('Create Knowledge Base');
    await expect(modal.locator('input')).toBeVisible();
  });

  test('should select an existing knowledge base', async ({ page }) => {
    // Select the test-kb we created earlier via API
    const selector = page.locator('.kb-selector select');
    await selector.selectOption('test-kb');

    // Verify the sidebar appears
    await expect(page.locator('.sidebar')).toBeVisible();

    // Verify file tree section appears
    await expect(page.locator('.file-tree-section')).toBeVisible();
  });

  test('should display sidebar with sections', async ({ page }) => {
    // Select a knowledge base
    await page.locator('.kb-selector select').selectOption('test-kb');

    // Check for uncommitted changes section
    const changesSection = page.locator('.sidebar-section').first();
    await expect(changesSection).toBeVisible();

    // Check for files section header
    const filesHeader = page.locator('.section-header:has-text("Files")');
    await expect(filesHeader).toBeVisible();
  });

  test('should display chat pane', async ({ page }) => {
    // Select a knowledge base
    await page.locator('.kb-selector select').selectOption('test-kb');

    // Check for chat pane
    const chatPane = page.locator('.chat-pane');
    await expect(chatPane).toBeVisible();

    // Check for thread tabs area
    const threadTabs = page.locator('.thread-tabs');
    await expect(threadTabs).toBeVisible();

    // Check for new thread button
    const newThreadBtn = page.locator('.new-thread-btn');
    await expect(newThreadBtn).toBeVisible();
  });

  test('should display file viewer pane', async ({ page }) => {
    // Select a knowledge base
    await page.locator('.kb-selector select').selectOption('test-kb');

    // Check for file viewer
    const fileViewer = page.locator('.file-viewer');
    await expect(fileViewer).toBeVisible();

    // Should show empty state initially
    const emptyViewer = page.locator('.empty-viewer');
    await expect(emptyViewer).toBeVisible();
  });

  test('should display file tree with README.md', async ({ page }) => {
    // Select a knowledge base
    await page.locator('.kb-selector select').selectOption('test-kb');

    // Wait for file tree to load
    await page.waitForSelector('.tree-item');

    // Check that README.md is listed
    const readmeItem = page.locator('.tree-item:has-text("README.md")');
    await expect(readmeItem).toBeVisible();
  });

  test('should show file content when file is clicked', async ({ page }) => {
    // Select a knowledge base
    await page.locator('.kb-selector select').selectOption('test-kb');

    // Wait for file tree to load
    await page.waitForSelector('.tree-item.file');

    // Click on README.md
    await page.locator('.tree-item:has-text("README.md")').click();

    // Verify file viewer shows file name
    const fileName = page.locator('.file-name');
    await expect(fileName).toHaveText('README.md');

    // Verify content is displayed (markdown rendered)
    const content = page.locator('.markdown-content, .code-content');
    await expect(content).toBeVisible();
  });

  test('should create and show a new chat thread', async ({ page }) => {
    // Select a knowledge base
    await page.locator('.kb-selector select').selectOption('test-kb');

    // Click new thread button
    await page.locator('.new-thread-btn').click();

    // Wait for thread to be created
    await page.waitForSelector('.thread-tab');

    // Check that a thread tab exists
    const threadTab = page.locator('.thread-tab').first();
    await expect(threadTab).toBeVisible();

    // Check that chat input is visible
    const chatInput = page.locator('.chat-input');
    await expect(chatInput).toBeVisible();
  });

  test('three-pane layout should be visible', async ({ page }) => {
    // Select a knowledge base
    await page.locator('.kb-selector select').selectOption('test-kb');

    // Verify all three panes are visible
    await expect(page.locator('.sidebar')).toBeVisible();
    await expect(page.locator('.chat-pane')).toBeVisible();
    await expect(page.locator('.file-viewer')).toBeVisible();
  });
});
