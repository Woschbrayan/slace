# Slace — local commands and deploy to the Hostinger server
# Usage: make help

SERVER     ?= root@76.13.172.186
REMOTE_DIR ?= /root/projects/post-wosch-ads
DOMAIN     ?= insta.woschsoftware.com
PORT       ?= 3041
APP        ?= post-wosch-ads
SERVER_IP  := $(word 2,$(subst @, ,$(SERVER)))
SSH        := ssh -o BatchMode=yes $(SERVER)

RSYNC_EXCLUDES := --exclude node_modules --exclude data --exclude '.env*' --exclude .git \
                  --exclude .DS_Store --exclude backups --exclude .claude --exclude review-videos --exclude previas --exclude scripts

.DEFAULT_GOAL := help
.PHONY: agent help dev check deploy env setup nginx ssl dns status logs restart stop ssh backup

help: ## List commands
	@grep -E '^[a-z-]+:.*?## ' $(MAKEFILE_LIST) | awk 'BEGIN{FS=":.*?## "}{printf "  make %-9s %s\n", $$1, $$2}'

dev: ## Run locally with .env (http://localhost:3000)
	npm run dev

check: ## Syntax check before deploy
	@node --check server.js && node --check lib/graph.js && node --check lib/store.js && node --check lib/legal.js && node --check public/app.js && node --check public/i18n.js
	@echo "✓ code OK"

deploy: check ## Send code changes to the server and reload the app
	$(SSH) "mkdir -p $(REMOTE_DIR) /root/projects/logs"
	rsync -az --delete $(RSYNC_EXCLUDES) ./ $(SERVER):$(REMOTE_DIR)/
	$(SSH) "cd $(REMOTE_DIR) && npm ci --omit=dev --no-audit --no-fund --loglevel=error && pm2 startOrReload ecosystem.config.cjs --update-env && pm2 save >/dev/null"
	@sleep 2
	@$(SSH) "curl -fsS http://127.0.0.1:$(PORT)/api/me >/dev/null" && echo "✓ deployed: https://$(DOMAIN)" || (echo "✗ app is not answering on port $(PORT) — run: make logs"; exit 1)

env: ## Upload .env.production as the server .env and reload
	@test -f .env.production || (echo "✗ .env.production not found"; exit 1)
	@grep -qE '^META_APP_SECRET=.+' .env.production || echo "! META_APP_SECRET is empty in .env.production — login will not work until you fill it"
	$(SSH) "mkdir -p $(REMOTE_DIR)"
	scp -q .env.production $(SERVER):$(REMOTE_DIR)/.env
	$(SSH) "chmod 600 $(REMOTE_DIR)/.env && cd $(REMOTE_DIR) && (pm2 describe $(APP) >/dev/null 2>&1 && pm2 reload $(APP) --update-env || true)"
	@echo "✓ .env updated on server"

nginx: ## Install/refresh the Nginx site for the domain
	scp -q deploy/nginx-$(DOMAIN).conf $(SERVER):/tmp/$(DOMAIN).conf
	$(SSH) "if [ -f /etc/nginx/sites-available/$(DOMAIN) ] && grep -q 'managed by Certbot' /etc/nginx/sites-available/$(DOMAIN); then echo 'Nginx site already has SSL from Certbot — left unchanged'; else mv /tmp/$(DOMAIN).conf /etc/nginx/sites-available/$(DOMAIN) && ln -sf /etc/nginx/sites-available/$(DOMAIN) /etc/nginx/sites-enabled/$(DOMAIN) && nginx -t && systemctl reload nginx && echo '✓ nginx site enabled'; fi"

dns: ## Check that the domain points to the server
	@IP=$$(dig +short $(DOMAIN) @1.1.1.1 | tail -1); \
	if [ "$$IP" = "$(SERVER_IP)" ]; then echo "✓ $(DOMAIN) -> $$IP"; else echo "✗ $(DOMAIN) -> '$$IP' (expected $(SERVER_IP)). Create an A record: insta -> $(SERVER_IP)"; exit 1; fi

ssl: dns ## Issue the HTTPS certificate (after DNS is live)
	$(SSH) "certbot --nginx -d $(DOMAIN) --non-interactive --agree-tos --redirect"
	@curl -fsS -o /dev/null https://$(DOMAIN)/privacy && echo "✓ https://$(DOMAIN) is live"

setup: ## First install: code + .env + nginx + SSL
	$(MAKE) env
	$(MAKE) deploy
	$(SSH) "pm2 startup systemd -u root --hp /root >/dev/null 2>&1; pm2 save >/dev/null"
	$(MAKE) nginx
	$(MAKE) ssl

status: ## Show app status on the server
	$(SSH) "pm2 describe $(APP) | grep -E 'status|uptime|restarts|memory' ; curl -s http://127.0.0.1:$(PORT)/api/me | head -c 300; echo"

logs: ## Tail app logs on the server
	$(SSH) "pm2 logs $(APP) --lines 80 --nostream"

agent: ## Run Lia with the Claude Code of this Mac (keep the window open)
	@SLACE_SERVER=$(SERVER) caffeinate -i node scripts/mac-agent.mjs

restart: ## Restart the app on the server
	$(SSH) "pm2 restart $(APP) --update-env"

stop: ## Stop the app on the server
	$(SSH) "pm2 stop $(APP)"

ssh: ## Open a shell in the project folder on the server
	ssh -t $(SERVER) "cd $(REMOTE_DIR) && exec bash -l"

backup: ## Copy the server data/ folder (tokens, logs) to ./backups
	mkdir -p backups/$$(date +%Y%m%d-%H%M%S)
	rsync -az $(SERVER):$(REMOTE_DIR)/data/ backups/$$(ls -t backups | head -1)/
	@echo "✓ backup saved in backups/"
