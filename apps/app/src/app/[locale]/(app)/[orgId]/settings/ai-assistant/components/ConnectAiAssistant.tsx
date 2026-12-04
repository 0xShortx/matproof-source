'use client';

import { Link } from '@/i18n/navigation';
import { Badge } from '@matproof/ui/badge';
import { Button } from '@matproof/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@matproof/ui/card';
import { Check, Copy, ExternalLink, KeyRound, Plug } from 'lucide-react';
import { useState } from 'react';
import { READ_TOOLS, WRITE_TOOLS } from './mcp-tools';

interface ConnectAiAssistantProps {
  orgId: string;
  mcpUrl: string;
}

function CopyBlock({ label, value }: { label: string; value: string }) {
  const [copied, setCopied] = useState(false);

  const copy = () => {
    void navigator.clipboard.writeText(value).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-4">
        <p className="text-sm font-medium">{label}</p>
        <Button variant="outline" size="sm" onClick={copy} aria-label={`Copy ${label}`}>
          {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
          <span className="ml-2">{copied ? 'Copied' : 'Copy'}</span>
        </Button>
      </div>
      <pre className="overflow-x-auto rounded-md bg-muted p-4 text-xs leading-relaxed">
        <code>{value}</code>
      </pre>
    </div>
  );
}

export function ConnectAiAssistant({ orgId, mcpUrl }: ConnectAiAssistantProps) {
  const cliCommand = `npx mcp-remote ${mcpUrl}`;
  const configJson = `{
  "mcpServers": {
    "matproof": {
      "command": "npx",
      "args": [
        "mcp-remote",
        "${mcpUrl}",
        "--header",
        "X-API-Key: \${MATPROOF_API_KEY}"
      ],
      "env": { "MATPROOF_API_KEY": "your-api-key" }
    }
  }
}`;

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Plug className="h-4 w-4" />
            Connect an AI assistant
          </CardTitle>
          <CardDescription>
            Matproof speaks the Model Context Protocol, so Claude, ChatGPT and
            other assistants can read this workspace directly. Ask them where
            you stand on DORA, why a control is failing, or what a policy says,
            and they answer from your data rather than from a guess.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <CopyBlock label="Server URL" value={mcpUrl} />

          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <Badge variant="secondary">Option 1</Badge>
              <p className="text-sm font-medium">Sign in with Matproof, no key needed</p>
            </div>
            <p className="text-sm text-muted-foreground">
              In an assistant that supports custom connectors, add the server
              URL above. It sends you here to sign in, and the connection then
              carries your own permissions. This is the option to pick if you
              are unsure.
            </p>
            <CopyBlock label="From a terminal" value={cliCommand} />
          </div>

          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <Badge variant="secondary">Option 2</Badge>
              <p className="text-sm font-medium">Use an organisation API key</p>
            </div>
            <p className="text-sm text-muted-foreground">
              For an assistant that reads a config file, or for anything
              unattended. Create a key first; it is shown once and stored
              hashed, so it cannot be read back later.
            </p>
            <Button variant="outline" size="sm" asChild>
              <Link href={`/${orgId}/settings/api-keys`}>
                <KeyRound className="mr-2 h-3.5 w-3.5" />
                Create an API key
              </Link>
            </Button>
            <CopyBlock label="Config file entry" value={configJson} />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>What the assistant can do</CardTitle>
          <CardDescription>
            Fifteen tools, chosen for what an assistant has a reason to call.
            This is not the whole API.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div>
            <p className="mb-3 text-sm font-medium">Reads</p>
            <ul className="space-y-2">
              {READ_TOOLS.map((tool) => (
                <li key={tool.name} className="flex flex-col gap-0.5 sm:flex-row sm:gap-3">
                  <code className="shrink-0 font-mono text-xs sm:w-64">{tool.name}</code>
                  <span className="text-sm text-muted-foreground">{tool.what}</span>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <p className="mb-1 text-sm font-medium">Changes</p>
            <p className="mb-3 text-sm text-muted-foreground">
              A write tool only appears when the key carries the scope beside
              it. A key without scopes has full access, the way it always has.
            </p>
            <ul className="space-y-2">
              {WRITE_TOOLS.map((tool) => (
                <li key={tool.name} className="flex flex-col gap-0.5 sm:flex-row sm:gap-3">
                  <code className="shrink-0 font-mono text-xs sm:w-64">{tool.name}</code>
                  <span className="text-sm text-muted-foreground">
                    {tool.what}{' '}
                    <Badge variant="outline" className="ml-1 font-mono text-[10px]">
                      {tool.scope}
                    </Badge>
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>What it cannot do</CardTitle>
        </CardHeader>
        <CardContent>
          <ul className="space-y-2 text-sm text-muted-foreground">
            <li>
              Reach another organisation. The connection is bound to one
              workspace by the credential, and no tool takes an organisation
              argument.
            </li>
            <li>
              Close a task that requires evidence until the evidence is
              attached.
            </li>
            <li>
              Create tasks or policies from nothing. Those come from the
              framework, not from a conversation.
            </li>
            <li>
              Audit or certify you. Matproof is software. An independent
              accredited body does that.
            </li>
          </ul>
          <div className="mt-6">
            <Button variant="outline" size="sm" asChild>
              <a
                href="https://matproof.com/developers"
                target="_blank"
                rel="noreferrer"
              >
                <ExternalLink className="mr-2 h-3.5 w-3.5" />
                API and MCP documentation
              </a>
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
