import { spawn } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';

function execCmd(bin: string, args: string[], env?: NodeJS.ProcessEnv): Promise<void> {
  return new Promise((resolve, reject) => {
    const child = spawn(bin, args, { env: { ...process.env, ...env } });
    let stderr = '';
    child.stderr.on('data', (d) => (stderr += d.toString()));
    child.on('error', reject);
    child.on('close', (code) => {
      if (code === 0) resolve();
      else reject(new Error(`${bin} exited ${code}: ${stderr.trim()}`));
    });
  });
}

/** Safely escapes a remote path for POSIX single-quoted shell execution */
function shellEscape(remotePath: string): string {
  return `'${remotePath.replace(/'/g, "'\\''")}'`;
}

export class ScpUpload {
  private socketPath: string;
  private baseArgs: string[];
  private target: string;
  private connectPromise: Promise<void> | null = null;

  constructor(private opts: {
    host: string;
    port?: number;
    username: string;
    privateKeyPath?: string;
    password?: string;
  }) {
    this.socketPath = `/tmp/ssh-mux-${crypto.randomBytes(6).toString('hex')}`;
    this.target = `${opts.username}@${opts.host}`;
    this.baseArgs = [
      '-o', 'StrictHostKeyChecking=no',
      '-o', 'UserKnownHostsFile=/dev/null',
      '-o', `ControlPath=${this.socketPath}`,
      '-o', 'ServerAliveInterval=15',
      '-o', 'ServerAliveCountMax=3',
      ...(opts.privateKeyPath ? ['-i', opts.privateKeyPath] : []),
    ];
  }

  /** Checks if the master socket is currently alive */
  async isAlive(): Promise<boolean> {
    try {
      await execCmd('ssh', ['-O', 'check', ...this.baseArgs, this.target]);
      return true;
    } catch {
      return false;
    }
  }

  /** Opens (or re-opens) the master socket safely */
  async connect(): Promise<void> {
    if (await this.isAlive()) return;

    if (!this.connectPromise) {
      this.connectPromise = (async () => {
        await fs.rm(this.socketPath, { force: true });

        // await fs.chmod(this.opts.privateKeyPath, 0o600);

        const args = [
          '-M',
          '-N',
          '-f',
          '-p', String(this.opts.port ?? 22),
          '-o', 'ControlPersist=60',
          ...this.baseArgs,
          this.target,
        ];

        if (this.opts.password && !this.opts.privateKeyPath) {
          await execCmd('sshpass', ['-e', 'ssh', ...args], { SSHPASS: this.opts.password });
        } else {
          await execCmd('ssh', args);
        }
      })().finally(() => {
        this.connectPromise = null;
      });
    }

    return this.connectPromise;
  }

  /** Runs an operation and retries once if the master socket disconnected */
  private async withRetry<T>(operation: () => Promise<T>): Promise<T> {
    await this.connect();

    try {
      return await operation();
    } catch (err: any) {
      const msg = err?.message ?? '';
      const isSocketError =
        msg.includes('Control socket') ||
        msg.includes('Broken pipe') ||
        msg.includes('Connection reset') ||
        msg.includes('Connection closed');

      if (!isSocketError) throw err;

      await this.close();
      await this.connect();
      return await operation();
    }
  }

  /** Uploads a local file to the remote server (creates remote folders automatically) */
  async upload(localPath: string, remotePath: string): Promise<void> {
    return this.withRetry(async () => {
      const port = String(this.opts.port ?? 22);
      const remoteDir = path.posix.dirname(remotePath);

      if (remoteDir !== '.' && remoteDir !== '/') {
        await execCmd('ssh', [
          '-p', port,
          ...this.baseArgs,
          this.target,
          `mkdir -p ${shellEscape(remoteDir)}`,
        ]);
      }

      await execCmd('scp', [
        '-P', port,
        ...this.baseArgs,
        localPath,
        `${this.target}:${remotePath}`,
      ]);
    });
  }

  /** Downloads a remote file to a local path (creates local folders automatically) */
  async download(remotePath: string, localPath: string): Promise<void> {
    return this.withRetry(async () => {
      const port = String(this.opts.port ?? 22);
      await fs.mkdir(path.dirname(localPath), { recursive: true });

      await execCmd('scp', [
        '-P', port,
        ...this.baseArgs,
        `${this.target}:${remotePath}`,
        localPath,
      ]);
    });
  }

  /** Deletes a remote file (pass recursive = true to delete a directory) */
  async delete(remotePath: string, recursive = false): Promise<void> {
    return this.withRetry(async () => {
      const port = String(this.opts.port ?? 22);
      const rmFlag = recursive ? '-rf' : '-f';

      await execCmd('ssh', [
        '-p', port,
        ...this.baseArgs,
        this.target,
        `rm ${rmFlag} ${shellEscape(remotePath)}`,
      ]);
    });
  }

  /** Cleanly closes the master socket and removes any leftover socket file */
  async close(): Promise<void> {
    await execCmd('ssh', ['-O', 'exit', ...this.baseArgs, this.target]).catch(() => {});
    await fs.rm(this.socketPath, { force: true });
  }
}
