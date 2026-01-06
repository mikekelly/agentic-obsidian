import { Router, Request, Response } from 'express';
import { getKnowledgeBaseService } from '../services/knowledgeBase.js';
import { getChatStore } from '../services/chatStore.js';

const router = Router();
const kbService = getKnowledgeBaseService();
const chatStore = getChatStore();

// Knowledge Bases
router.get('/knowledge-bases', async (_req: Request, res: Response) => {
  try {
    const knowledgeBases = await kbService.listKnowledgeBases();
    res.json(knowledgeBases);
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Unknown error' });
  }
});

router.post('/knowledge-bases', async (req: Request, res: Response) => {
  try {
    const { name } = req.body;
    if (!name) {
      res.status(400).json({ error: 'Name is required' });
      return;
    }
    const kb = await kbService.createKnowledgeBase(name);
    res.status(201).json(kb);
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Unknown error' });
  }
});

router.get('/knowledge-bases/:name', async (req: Request, res: Response) => {
  try {
    const kb = await kbService.getKnowledgeBase(req.params.name);
    if (!kb) {
      res.status(404).json({ error: 'Knowledge base not found' });
      return;
    }
    res.json(kb);
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Unknown error' });
  }
});

// File Tree
router.get('/knowledge-bases/:name/files', async (req: Request, res: Response) => {
  try {
    const fileTree = await kbService.getFileTree(req.params.name);
    res.json(fileTree);
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Unknown error' });
  }
});

// File Content
router.get('/knowledge-bases/:name/files/*', async (req: Request, res: Response) => {
  try {
    const filePath = req.params[0];
    const content = await kbService.getFileContent(req.params.name, filePath);
    res.json({ content });
  } catch (error) {
    if (error instanceof Error && error.message === 'File not found') {
      res.status(404).json({ error: 'File not found' });
      return;
    }
    res.status(500).json({ error: error instanceof Error ? error.message : 'Unknown error' });
  }
});

// Git Status
router.get('/knowledge-bases/:name/git/status', async (req: Request, res: Response) => {
  try {
    const changes = await kbService.getGitStatus(req.params.name);
    res.json(changes);
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Unknown error' });
  }
});

// Chat Threads
router.get('/knowledge-bases/:name/threads', async (req: Request, res: Response) => {
  try {
    const threads = await chatStore.getThreads(req.params.name);
    res.json(threads);
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Unknown error' });
  }
});

router.post('/knowledge-bases/:name/threads', async (req: Request, res: Response) => {
  try {
    const { title } = req.body;
    const thread = await chatStore.createThread(req.params.name, title);
    res.status(201).json(thread);
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Unknown error' });
  }
});

router.get('/knowledge-bases/:name/threads/:threadId', async (req: Request, res: Response) => {
  try {
    const thread = await chatStore.getThread(req.params.name, req.params.threadId);
    if (!thread) {
      res.status(404).json({ error: 'Thread not found' });
      return;
    }
    res.json(thread);
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Unknown error' });
  }
});

router.delete('/knowledge-bases/:name/threads/:threadId', async (req: Request, res: Response) => {
  try {
    await chatStore.deleteThread(req.params.name, req.params.threadId);
    res.status(204).send();
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Unknown error' });
  }
});

export default router;
