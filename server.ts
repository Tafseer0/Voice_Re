import dotenv from 'dotenv';
dotenv.config();

import express, { Request, Response, NextFunction } from 'express';
import { createServer as createViteServer } from 'vite';
import path from 'path';
import multer from 'multer';
import { google, sheets_v4 } from 'googleapis';
import { v4 as uuidv4 } from 'uuid';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import fs from 'fs';
import { Readable } from 'stream';

const app = express();
app.set('trust proxy', 1);
const PORT = 3000;
const upload = multer({ storage: multer.memoryStorage() });

app.use(cors({
  origin: (origin, callback) => {
    // Reflect origin to satisfy credentials: true
    callback(null, true);
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With', 'Accept', 'Cookie', 'Origin', 'X-HTTP-Method-Override'],
  exposedHeaders: ['Set-Cookie'],
}));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
const secret = process.env.SESSION_SECRET || 'spirelab-secret';
// Handle both ESM and CJS import patterns for cookie-parser
const cookieMiddleware = typeof cookieParser === 'function' 
  ? cookieParser(secret) 
  : (cookieParser as any).default(secret);
app.use(cookieMiddleware);

// Helper to extract ID from potential URL string
function extractId(input: string | undefined): string {
  if (!input) return '';
  const val = input.trim();
  // Extract ID between /d/ and / or folders/ and / (or end of string)
  const match = val.match(/(?:\/d\/|folders\/)([a-zA-Z0-9_-]+)/);
  return match ? match[1] : val;
}

// Google Auth Setup
const privateKey = (process.env.GOOGLE_PRIVATE_KEY || '')
  .replace(/^"(.*)"$/, '$1') // Remove leading/trailing quotes
  .replace(/\\n/g, '\n');

const auth = new google.auth.JWT({
  email: process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL,
  key: privateKey,
  scopes: ['https://www.googleapis.com/auth/spreadsheets', 'https://www.googleapis.com/auth/drive']
});

const sheets = google.sheets({ version: 'v4', auth });
const drive = google.drive({ version: 'v3', auth });

const SHEET_ID = extractId(process.env.GOOGLE_SHEET_ID);
const FOLDER_ID = extractId(process.env.GOOGLE_DRIVE_FOLDER_ID);

// Helper to get sheet data
async function getSheetValues(range: string) {
  try {
    const response = await sheets.spreadsheets.values.get({
      spreadsheetId: SHEET_ID,
      range,
    });
    return response.data.values || [];
  } catch (error: any) {
    console.error('Error fetching sheet data:', error);
    // Throw error so routes can handle system-level issues (like disabled APIs)
    throw error;
  }
}

// API Routes

// Health check & Diagnostic
app.get('/api/health', async (req: Request, res: Response) => {
  const diagnostics: any = {
    status: 'ok',
    config: {
      sheetId: !!SHEET_ID,
      folderId: !!FOLDER_ID,
      serviceAccount: !!process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL,
    }
  };

  try {
    // Quick test of Sheet access
    if (SHEET_ID) {
      const test = await sheets.spreadsheets.get({ spreadsheetId: SHEET_ID });
      diagnostics.sheetTitle = test.data.properties?.title;
      diagnostics.sheetStatus = 'Accessible (Read)';
      // NEW: List all sheet titles to debug matching
      diagnostics.availableSheets = test.data.sheets?.map(s => s.properties?.title) || [];
    }
    
    // Quick test of Drive access
    if (FOLDER_ID) {
      const testFolder = await drive.files.get({ 
        fileId: FOLDER_ID, 
        fields: 'name',
        supportsAllDrives: true 
      } as any);
      diagnostics.folderName = testFolder.data.name;
      diagnostics.folderStatus = 'Accessible (Read)';
    }

    // NEW: Session Debugging 
    const userCookie = req.signedCookies.user;
    if (userCookie) {
      const user = JSON.parse(userCookie);
      diagnostics.currentUser = {
        id: user.id,
        name: user.name,
        role: user.role
      };
    } else {
      diagnostics.currentUser = "No active session found";
    }

    // NEW: Data Preview
    if (SHEET_ID) {
      const rawData = await getSheetValues('Assignments!A1:G10');
      diagnostics.assignmentsRaw = rawData;
    }
  } catch (err: any) {
    diagnostics.error = err.message;
    diagnostics.status = 'error';
  }

  res.json(diagnostics);
});

// Login
app.post('/api/auth/login', async (req: Request, res: Response) => {
  const { userId, password } = req.body;
  if (!userId || !password) {
    return res.status(400).json({ error: 'Missing credentials' });
  }

  try {
    const users = await getSheetValues('Users!A2:D'); // ID, Password, Name, Role
    const user = users.find(row => {
      const rowUserId = String(row[0] || '').toLowerCase().trim();
      const inputUserId = String(userId).toLowerCase().trim();
      return rowUserId === inputUserId && String(row[1]) === String(password);
    });

    if (user) {
      res.cookie('user', JSON.stringify({ id: user[0], name: user[2], role: user[3] }), {
        httpOnly: true,
        signed: true,
        maxAge: 7 * 24 * 60 * 60 * 1000, // 1 week
        sameSite: 'none',
        secure: true,
      });
      return res.json({ id: user[0], name: user[2], role: user[3] });
    }
    res.status(401).json({ error: 'Invalid ID or password' });
  } catch (err: any) {
    if (err.message?.includes('API has not been used')) {
      return res.status(500).json({ error: 'Google Sheets API is not enabled in Cloud Console.' });
    }
    if (err.message?.includes('Unable to parse range')) {
      return res.status(500).json({ error: 'Database structure error: Ensure your Google Sheet has tabs named "Users" and "Assignments".' });
    }
    res.status(500).json({ error: 'System error connecting to database' });
  }
});

// Logout
app.post('/api/auth/logout', (req: Request, res: Response) => {
  res.clearCookie('user', { sameSite: 'none', secure: true });
  res.json({ status: 'logged out' });
});

// Session
app.get('/api/auth/session', (req: Request, res: Response) => {
  const userCookie = req.signedCookies.user;
  if (userCookie) {
    return res.json(JSON.parse(userCookie));
  }
  res.status(401).json({ error: 'Not authenticated' });
});

// Tasks (Scripts)
app.get('/api/tasks', async (req: Request, res: Response) => {
  const userCookie = req.signedCookies.user;
  if (!userCookie) {
    console.error('Task Fetch Error: No user session cookie found.');
    return res.status(401).json({ error: 'Not authenticated' });
  }
  
  const user = JSON.parse(userCookie);
  console.log(`\n--- FETCHING TASKS (v2) ---`);
  console.log(`Current Operator: ID=${user.id}, NAME=${user.name}`);

  try {
    // Fetch values from Assignments tab - using a broader range
    const assignments = await getSheetValues('Assignments!A:Z'); 
    console.log(`Raw data from Assignments: ${assignments.length} total rows`);
    
    if (assignments.length < 1) return res.json([]);

    // Map column headers to indices
    const headers = assignments[0].map((h: any) => String(h).toLowerCase().trim());
    let userCol = headers.indexOf('userid');
    if (userCol === -1) userCol = headers.indexOf('user');
    if (userCol === -1) userCol = headers.indexOf('id');
    
    // Support both 'Script' and 'Tasks' as header names
    let scriptCol = headers.indexOf('tasks');
    if (scriptCol === -1) scriptCol = headers.indexOf('script');
    if (scriptCol === -1) scriptCol = headers.indexOf('task');
    
    const statusCol = headers.indexOf('status');
    const linkCol = headers.indexOf('access link');
    const idCol = headers.indexOf('taskid');

    console.log(`Column Discovery: Headers=[${headers.join('|')}] User=${userCol}, Script=${scriptCol}, Status=${statusCol}`);

    // Filter rows
    const dataRows = assignments.slice(1);
    const userTasks = dataRows
      .map((data, i) => ({ data, originalRow: i + 2 }))
      .filter(item => {
        const row = item.data;
        if (!row || row.length === 0) return false;
        
        const targetId = String(user.id || '').toLowerCase().trim();
        const targetName = String(user.name || '').toLowerCase().trim();

        // Match logic:
        // 1. If we found a User column, check it.
        // 2. If we didn't find a User column, search the ENTIRE row for a match.
        let isMatch = false;
        
        if (userCol !== -1) {
            const val = String(row[userCol] || '').toLowerCase().trim();
            isMatch = (val === targetId || val === targetName);
        } else {
            // Search every cell in the row as a fallback
            isMatch = row.some((cell: any) => {
                const val = String(cell || '').toLowerCase().trim();
                return val === targetId || val === targetName;
            });
        }

        if (isMatch) {
          const scriptVal = row[scriptCol !== -1 ? scriptCol : (scriptCol = 1)];
          console.log(`[FOUND MATCH] Row ${item.originalRow}: UserFound=${targetName}, ScriptFound=${scriptVal}`);
        }
        return isMatch;
      })
      .map(item => ({
        userId: item.data[userCol !== -1 ? userCol : 0] || user.id,
        script: item.data[scriptCol !== -1 ? scriptCol : 1] || '--- Script Content Missing ---',
        status: item.data[statusCol !== -1 ? statusCol : 2] || 'pending',
        driveUrl: item.data[linkCol !== -1 ? linkCol : 3] || '',
        date: item.data[4] || '', 
        taskId: item.data[idCol !== -1 ? idCol : 5] || `task-${item.originalRow}`,
        row: item.originalRow
      }));

    console.log(`Filtering complete. Found ${userTasks.length} tasks matching this session.`);
    res.json(userTasks);
  } catch (error: any) {
    console.error('Task Fetch Fatal Error:', error.message);
    res.status(500).json({ error: 'Database Uplink Failed' });
  }
});

// Upload
app.post('/api/upload', upload.single('audio'), async (req: any, res) => {
  const userCookie = req.signedCookies.user;
  if (!userCookie) return res.status(401).json({ error: 'Not authenticated' });
  const user = JSON.parse(userCookie);

  const { taskId, row } = req.body;
  const file = req.file;

  console.log(`\n--- UPLOAD ATTEMPT ---`);
  console.log(`User: ${user.name} (${user.id})`);
  console.log(`Task ID: ${taskId}, Targeted Row: ${row}`);

  if (!file) {
    console.error('Upload Error: No file in request');
    return res.status(400).json({ error: 'No audio file provided' });
  }
  if (!FOLDER_ID || !SHEET_ID) {
    console.error('Upload Error: Environment variables incomplete');
    return res.status(500).json({ error: 'System config incomplete: Missing Sheet or Folder ID.' });
  }

  try {
    const fileName = `Recording_${user.name || user.id}_${Date.now()}.wav`;
    
    console.log(`Step 1: Preparing buffer stream`);
    const bufferStream = new Readable();
    bufferStream.push(file.buffer);
    bufferStream.push(null);
    
    console.log(`Step 2: Uploading to Drive (Folder ID: ${FOLDER_ID})`);
    const driveRes = await drive.files.create({
      requestBody: {
        name: fileName,
        parents: [FOLDER_ID],
      },
      media: {
        mimeType: 'audio/wav',
        body: bufferStream,
      },
      fields: 'id, webViewLink, webContentLink',
      supportsAllDrives: true,
    } as any);
    
    const driveUrl = driveRes.data.webViewLink || driveRes.data.webContentLink;
    console.log(`Step 3: Drive upload success. Link: ${driveUrl}`);

    const sheetRow = parseInt(row);
    if (!isNaN(sheetRow)) {
      console.log(`Step 5: Updating Sheet (Row: ${sheetRow})`);
      await sheets.spreadsheets.values.update({
        spreadsheetId: SHEET_ID,
        range: `Assignments!C${sheetRow}:E${sheetRow}`,
        valueInputOption: 'USER_ENTERED',
        requestBody: {
          values: [['completed', driveUrl, new Date().toLocaleString()]],
        },
      });
      console.log(`Step 6: Sheet updated successfully.`);
    } else {
      console.warn('Step 5: SKIPPED (Invalid row provided)');
    }

    console.log(`--- UPLOAD COMPLETE ---\n`);
    res.json({ status: 'success', driveUrl });
  } catch (error: any) {
    console.error('\n--- UPLOAD FAILED ---');
    console.error(error);
    
    if (error.message?.includes('storage quota')) {
      return res.status(500).json({ 
        error: 'CRITICAL QUOTA ERROR: Service Accounts have 0 storage. To fix this, you MUST move your recording folder into a "Shared Drive" (Workspace feature) and add the service account email as an Editor to that Shared Drive.' 
      });
    }
    if (error.message?.includes('permission') || error.message?.includes('403')) {
      return res.status(403).json({
        error: 'Permission Denied: Ensure BOTH the Google Sheet and Drive Folder are shared with ' + process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL + ' as Editor.'
      });
    }
    res.status(500).json({ error: 'System Failure: ' + (error.message || 'Unknown error during sync.') });
  }
});

// Admin: All users
app.get('/api/admin/users', async (req: Request, res: Response) => {
  const userCookie = req.signedCookies.user;
  if (!userCookie) return res.status(401).json({ error: 'Not authenticated' });
  const user = JSON.parse(userCookie);
  if (user.role !== 'admin') return res.status(403).json({ error: 'Forbidden' });

  const users = await getSheetValues('Users!A2:D');
  res.json(users.map(u => ({ id: u[0], name: u[2], role: u[3] })));
});

// Admin: All assignments
app.get('/api/admin/assignments', async (req: Request, res: Response) => {
  const userCookie = req.signedCookies.user;
  if (!userCookie) return res.status(401).json({ error: 'Not authenticated' });
  const user = JSON.parse(userCookie);
  if (user.role !== 'admin') return res.status(403).json({ error: 'Forbidden' });

  const assignments = await getSheetValues('Assignments!A2:F');
  res.json(assignments.map((row, i) => ({
    userId: row[0],
    script: row[1],
    status: row[2],
    driveUrl: row[3],
    date: row[4],
    row: i + 2
  })));
});

// Vite middleware
async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', async () => {
    console.log(`\n--- SYSTEM STARTUP ---`);
    console.log(`Port: ${PORT}`);
    console.log(`Service Account: ${process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL || 'MISSING'}`);
    console.log(`Sheet ID: ${SHEET_ID ? 'Loaded OK (' + SHEET_ID.substring(0, 5) + '...)' : 'MISSING'}`);
    console.log(`Folder ID: ${FOLDER_ID ? 'Loaded OK (' + FOLDER_ID.substring(0, 5) + '...)' : 'MISSING'}`);
    
    // Quick Verification
    try {
      if (SHEET_ID) await sheets.spreadsheets.get({ spreadsheetId: SHEET_ID });
      console.log('Sheet Access: VERIFIED');
    } catch (e: any) {
      console.error('Sheet Access: FAILED -', e.message);
    }

    try {
      if (FOLDER_ID) {
        await drive.files.get({ 
          fileId: FOLDER_ID, 
          fields: 'id, name',
          supportsAllDrives: true 
        } as any);
      }
      console.log('Drive Access: VERIFIED');
    } catch (e: any) {
      console.error('Drive Access: FAILED -', e.message);
    }

    console.log(`--- SYSTEM READY ---\n`);
  });
}

startServer();
