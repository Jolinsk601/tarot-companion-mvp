// 双端同屏实时联动核心控制器
window.App = {
  state: {
    currentBossId: "boss-1",
    selectedTopic: "情感复合 / 前任潜意识想法",
    drawnCards: [],       // [{ posLabel, card, isReversed }]
    fourthCard: null,     // { card, isReversed }
    copilotStyle: "gentle",
    kbFilter: "ALL",
    chats: [],
    activeChatId: "chat-xingyue",
    bossAiHistory: []
  },

  init() {
    this.state.chats = JSON.parse(JSON.stringify(window.APP_DATA.initialChats));
    const boss = this.getCurrentBoss();
    this.state.bossAiHistory = [
      {
        from: "ai",
        text: `嗨 ${boss.name}~ 我是你的私人情绪树洞灵犀。作为${boss.astro.split("·")[0].replace("太阳", "")}${boss.mbti}，今晚心里有什么放不下的念头，随时跟我聊聊，我会陪你理清脉络 ✨`
      }
    ];
    AIEngine.lastTrace.systemPrompt = AIEngine.prompts.copilot;
    AIEngine.lastTrace.memoryInjected = boss.summary100;

    this.bindEvents();
    this.renderBossSelector();
    this.updateApiBadge();
    this.renderAll();
  },

  getCurrentBoss() {
    return window.APP_DATA.existingBosses.find(b => b.id === this.state.currentBossId) || window.APP_DATA.existingBosses[0];
  },

  bindEvents() {
    // 顶部三视图切换
    document.querySelectorAll(".global-tab").forEach(btn => {
      btn.addEventListener("click", () => this.switchGlobalView(btn.dataset.view));
    });

    // 切换当前演示老板
    document.getElementById("bossSelector").addEventListener("change", (e) => {
      this.selectBoss(e.target.value);
    });

    // 老板端底部 Tab 切换
    document.querySelectorAll(".phone-nav-btn").forEach(btn => {
      btn.addEventListener("click", () => this.switchPhoneTab(btn.dataset.ptab));
    });

    // 陪玩师工作台 Tab 切换
    document.querySelectorAll(".wb-tab").forEach(btn => {
      btn.addEventListener("click", () => this.switchWbTab(btn.dataset.wbtab));
    });

    // 占卜方向选择
    document.querySelectorAll("#topicPills .topic-pill").forEach(pill => {
      pill.addEventListener("click", () => {
        document.querySelectorAll("#topicPills .topic-pill").forEach(p => p.classList.remove("active"));
        pill.classList.add("active");
        this.state.selectedTopic = pill.dataset.topic;
      });
    });

    // 抽牌与解锁底牌
    document.getElementById("drawCardsBtn").addEventListener("click", () => this.drawThreeCards());
    document.getElementById("unlockFourthBtn").addEventListener("click", () => this.unlockFourthCard());

    // 老板端 AI 树洞发送
    document.getElementById("bossAiSendBtn").addEventListener("click", () => this.sendBossTreehole());
    document.getElementById("bossAiInput").addEventListener("keydown", (e) => {
      if (e.key === "Enter") this.sendBossTreehole();
    });

    // 知识库分类筛选
    document.querySelectorAll("#kbCategoryBar .topic-pill").forEach(btn => {
      btn.addEventListener("click", () => {
        document.querySelectorAll("#kbCategoryBar .topic-pill").forEach(b => b.classList.remove("active"));
        btn.classList.add("active");
        this.state.kbFilter = btn.dataset.kbcat;
        this.renderKnowledgeBase();
      });
    });

    // API 配置弹窗
    document.getElementById("openApiModalBtn").addEventListener("click", () => this.openApiModal());
  },

  switchGlobalView(viewId) {
    document.querySelectorAll(".global-tab").forEach(b => b.classList.toggle("active", b.dataset.view === viewId));
    document.querySelectorAll(".view-section").forEach(s => s.classList.toggle("active", s.id === viewId));
    if (viewId === "view-architect") {
      this.renderArchitectTrace();
    }
  },

  switchPhoneTab(tabId) {
    document.querySelectorAll(".phone-nav-btn").forEach(b => b.classList.toggle("active", b.dataset.ptab === tabId));
    document.querySelectorAll(".phone-tab-page").forEach(p => p.classList.toggle("active", p.id === tabId));
  },

  switchWbTab(tabId) {
    document.querySelectorAll(".wb-tab").forEach(b => b.classList.toggle("active", b.dataset.wbtab === tabId));
    document.querySelectorAll(".wb-page").forEach(p => p.classList.toggle("active", p.id === tabId));
  },

  pulseBridge(label) {
    const el = document.getElementById("syncBridgeLabel");
    if (!el) return;
    el.textContent = label || "双端数据实时同步";
    el.classList.add("pulsing");
    setTimeout(() => {
      el.classList.remove("pulsing");
      el.textContent = "双端实时联动中";
    }, 1800);
  },

  showToast(msg) {
    const t = document.getElementById("globalToast");
    t.textContent = msg;
    t.classList.add("show");
    clearTimeout(this._toastTimer);
    this._toastTimer = setTimeout(() => t.classList.remove("show"), 3600);
  },

  renderBossSelector() {
    const sel = document.getElementById("bossSelector");
    sel.innerHTML = window.APP_DATA.existingBosses.map(b =>
      `<option value="${b.id}" ${b.id === this.state.currentBossId ? "selected" : ""}>${b.avatar} ${b.name} (${b.astro.split("·")[0].trim()} · ${b.focusTopic.split("/")[0].trim()})</option>`
    ).join("");
  },

  selectBoss(bossId) {
    this.state.currentBossId = bossId;
    this.state.drawnCards = [];
    this.state.fourthCard = null;
    const boss = this.getCurrentBoss();
    this.state.selectedTopic = boss.focusTopic;
    this.state.bossAiHistory = [
      {
        from: "ai",
        text: `嗨 ${boss.name}~ 欢迎回来！记得你最近一直在关注「${boss.focusTopic}」，今天心情怎么样？`
      }
    ];
    document.getElementById("bossSelector").value = bossId;
    this.renderAll();
    this.pulseBridge("切换当前服务老板");
    this.showToast(`已切换演示角色为：${boss.name}（${boss.vipLevel}），双端档案与牌桌已同步刷新`);
  },

  renderAll() {
    const boss = this.getCurrentBoss();
    document.getElementById("phoneBossBadge").textContent = boss.vipLevel.split(" ").pop() || "VIP";
    document.getElementById("wbLiveStatus").textContent = `🟢 正在服务：${boss.name} (${boss.vipLevel})`;
    document.getElementById("dailyTipBanner").textContent = boss.dailyTip;

    this.renderCardSlots();
    this.renderDiscoverFeed();
    this.renderBossAiTab();
    this.renderChatCenter();
    this.renderBossProfile();

    this.renderPreCallBrief();
    this.renderCrmLists();
    this.renderTodos();
    this.renderKnowledgeBase();
    this.renderMethodology();
    this.renderArchitectTrace();
  },

  // ========== 老板端渲染 ==========
  renderCardSlots() {
    const labels = ["过去 · 根源", "现在 · 卡点", "未来 · 转机"];
    const container = document.getElementById("bossCardSlots");
    if (this.state.drawnCards.length === 0) {
      container.innerHTML = labels.map(l => `
        <div class="tarot-card-slot">
          <span class="slot-pos-label">${l}</span>
          <div style="font-size:22px;opacity:0.45;">✦</div>
          <div style="font-size:10.5px;color:var(--text-muted);margin-top:4px;">待抽牌</div>
        </div>
      `).join("");
      document.getElementById("fourthCardBox").style.display = "none";
      document.getElementById("copilotMirrorStatus").style.display = "block";
      document.getElementById("copilotOutputArea").style.display = "none";
    } else {
      container.innerHTML = this.state.drawnCards.map(item => `
        <div class="tarot-card-slot flipped">
          <span class="slot-pos-label">${item.posLabel}</span>
          <div class="card-numeral">${item.card.numeral}</div>
          <div class="card-emblem ${item.isReversed ? "reversed" : ""}">${item.card.icon}</div>
          <div class="card-title-cn">${item.card.name}</div>
          <span class="card-orient ${item.isReversed ? "orient-rev" : "orient-up"}">${item.isReversed ? "逆位" : "正位"}</span>
        </div>
      `).join("");
      document.getElementById("fourthCardBox").style.display = "flex";
    }
  },

  renderDiscoverFeed() {
    document.getElementById("discoverFeedList").innerHTML = window.APP_DATA.discoverFeed.map(item => `
      <div class="card" style="padding:10px 12px;margin-bottom:8px;">
        <div style="font-size:10.5px;color:var(--gold);font-weight:600;">${item.tag}</div>
        <div style="font-size:12.5px;font-weight:700;margin:3px 0;">${item.title}</div>
        <div style="font-size:11px;color:var(--text-muted);margin-bottom:7px;">${item.sub}</div>
        <button class="btn btn-ghost" style="padding:4px 10px;font-size:11px;" onclick="App.drawThreeCards()">🔮 ${item.cta}</button>
      </div>
    `).join("");
  },

  renderBossAiTab() {
    const boss = this.getCurrentBoss();
    document.getElementById("aiTabPersonaTags").innerHTML = boss.personaTags
      .map((t, i) => `<span class="tag ${i === boss.personaTags.length - 1 ? "tag-gold" : "tag-purple"}"># ${t}</span>`)
      .join("");
    document.getElementById("aiTabMicroTip").innerHTML = `💡 <strong>日常微提示：</strong>${boss.dailyTip}`;

    const stream = document.getElementById("bossAiStream");
    stream.innerHTML = this.state.bossAiHistory.map(m => {
      if (m.type === "referral") {
        return `
          <div class="card card-gold" style="margin:4px 0;padding:10px;">
            <div style="font-size:11.5px;font-weight:700;color:var(--gold);">✨ AI 灵犀为你精准匹配在线塔罗师</div>
            <div style="font-size:11.5px;margin:4px 0;"><strong>塔罗陪玩 · 星月</strong>（契合度 97% · 擅长${m.domain}）</div>
            <button class="btn btn-gold btn-block" style="padding:6px;font-size:11.5px;margin-top:4px;" onclick="App.switchPhoneTab('p-tab-explore');App.drawThreeCards();">🔮 携带当前心事一键上桌抽牌</button>
          </div>
        `;
      }
      return `<div class="bubble ${m.from === "user" ? "bubble-user" : "bubble-ai"}">${m.text}</div>`;
    }).join("");
    stream.scrollTop = stream.scrollHeight;
  },

  quickFillTreehole(text) {
    document.getElementById("bossAiInput").value = text;
    this.sendBossTreehole();
  },

  async sendBossTreehole() {
    const input = document.getElementById("bossAiInput");
    const val = input.value.trim();
    if (!val) return;
    input.value = "";

    const boss = this.getCurrentBoss();
    this.state.bossAiHistory.push({ from: "user", text: val });
    this.renderBossAiTab();

    const res = await AIEngine.replyBossTreehole(val, boss);
    if (!boss.personaTags.includes(res.detectedTag)) {
      boss.personaTags.push(res.detectedTag);
    }
    boss.dailyTip = res.microTip;

    this.state.bossAiHistory.push({ from: "ai", text: res.reply });
    this.state.bossAiHistory.push({ from: "ai", type: "referral", domain: res.domain });

    // 同步将高意向动态推入右侧陪玩师的推荐用户池顶部
    const existingRec = window.APP_DATA.recommendedPool.find(r => r.name.includes(boss.name));
    if (!existingRec) {
      window.APP_DATA.recommendedPool.unshift({
        id: "rec-live-" + Date.now(),
        name: `${boss.name} (实时高意向)`,
        avatar: boss.avatar,
        astroMbti: `${boss.astro.split("·")[0].replace("太阳", "")} · ${boss.mbti} · ${boss.vipLevel}`,
        activeDays: "刚刚在「我的AI树洞」倾诉 · 情绪共鸣峰值",
        matchScore: 98,
        matchedSkills: [res.domain, "冷读共情", "潜意识牌阵"],
        desensitizedNeed: `AI 脱敏同步：该老板刚刚倾诉【${res.domain}】议题，新增画像 #${res.detectedTag}，当前连麦转化率极高`,
        pinged: false
      });
    }

    this.renderBossAiTab();
    this.renderBossProfile();
    this.renderCrmLists();
    this.renderArchitectTrace();
    this.pulseBridge("画像更新 → 推入推荐池");
    this.showToast(`✨ 老板立体画像新增「#${res.detectedTag}」，脱敏高意向信号已同步至陪玩师推荐用户池！`);
  },

  // ========== 消息中心双端互通 ==========
  renderChatCenter() {
    const totalUnread = this.state.chats.reduce((acc, c) => acc + (c.unread || 0), 0);
    const badge = document.getElementById("totalUnreadBadge");
    badge.style.display = totalUnread > 0 ? "grid" : "none";
    badge.textContent = totalUnread;

    const listEl = document.getElementById("chatThreadList");
    listEl.innerHTML = this.state.chats.map(c => {
      const lastMsg = c.messages[c.messages.length - 1]?.text || "";
      return `
        <div class="card" style="padding:10px 12px;cursor:pointer;display:flex;align-items:center;gap:10px;" onclick="App.openChatThread('${c.id}')">
          <div style="font-size:24px;">${c.avatar}</div>
          <div style="flex:1;min-width:0;">
            <div style="display:flex;justify-content:space-between;align-items:center;">
              <strong style="font-size:12.5px;">${c.sender}</strong>
              <span style="font-size:10.5px;color:var(--text-muted);">${c.time}</span>
            </div>
            <div style="font-size:10.5px;color:var(--gold);">${c.roleTag}</div>
            <div style="font-size:11.5px;color:var(--text-muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;margin-top:2px;">${lastMsg}</div>
          </div>
          ${c.unread > 0 ? `<span class="tag tag-rose">${c.unread}</span>` : ""}
        </div>
      `;
    }).join("");

    // 若当前打开了会话详情则同步刷新详情
    const activeChat = this.state.chats.find(c => c.id === this.state.activeChatId);
    if (activeChat) {
      document.getElementById("activeChatTitle").textContent = activeChat.sender;
      const msgBox = document.getElementById("privateChatMessages");
      msgBox.innerHTML = activeChat.messages.map(m => `
        <div class="bubble ${m.from === "boss" ? "bubble-user" : "bubble-ai"}">
          <div>${m.text}</div>
          ${m.withInvite ? `<button class="btn btn-gold btn-block" style="margin-top:7px;padding:5px;font-size:11px;" onclick="App.switchPhoneTab('p-tab-explore');App.drawThreeCards();">🔮 接受赠签邀约 · 开启同步牌桌</button>` : ""}
        </div>
      `).join("");
      msgBox.scrollTop = msgBox.scrollHeight;
    }
  },

  openChatThread(chatId) {
    this.state.activeChatId = chatId;
    const chat = this.state.chats.find(c => c.id === chatId);
    if (chat) chat.unread = 0;
    document.getElementById("msgListView").style.display = "none";
    document.getElementById("msgDetailView").style.display = "block";
    this.renderChatCenter();
  },

  backToChatList() {
    document.getElementById("msgDetailView").style.display = "none";
    document.getElementById("msgListView").style.display = "block";
    this.renderChatCenter();
  },

  bossSendPrivateMsg() {
    const inp = document.getElementById("privateChatInput");
    const txt = inp.value.trim();
    if (!txt) return;
    inp.value = "";
    const chat = this.state.chats.find(c => c.id === this.state.activeChatId);
    if (!chat) return;
    chat.messages.push({ from: "boss", text: txt, time: "刚刚" });
    setTimeout(() => {
      chat.messages.push({
        from: "companion",
        text: "收到啦老板~ 我已经把牌桌净好能量了，点下方按钮咱们直接边看牌面边细聊 ✨",
        withInvite: true,
        time: "刚刚"
      });
      this.renderChatCenter();
    }, 450);
    this.renderChatCenter();
  },

  renderBossProfile() {
    const boss = this.getCurrentBoss();
    document.getElementById("bossProfileHeader").innerHTML = `
      <div style="display:flex;align-items:center;gap:12px;">
        <div style="width:52px;height:52px;border-radius:16px;background:rgba(245,196,105,0.16);display:grid;place-items:center;font-size:28px;border:1px solid var(--border-gold);">${boss.avatar}</div>
        <div>
          <div style="display:flex;align-items:center;gap:6px;">
            <strong style="font-size:15px;">${boss.name}</strong>
            <span class="tag tag-gold">${boss.vipLevel}</span>
          </div>
          <div style="font-size:11.5px;color:var(--text-muted);margin-top:2px;">生日：${boss.birthday} · MBTI：<strong>${boss.mbti}</strong></div>
          <div style="font-size:11.5px;color:#e9d5ff;margin-top:2px;">星盘：${boss.astro}</div>
        </div>
      </div>
    `;

    document.getElementById("profilePersonaCloud").innerHTML = boss.personaTags
      .map(t => `<span class="tag tag-purple"># ${t}</span>`).join("");

    document.getElementById("savedSignCardsList").innerHTML = boss.savedCards.map(c => `
      <div style="padding:9px 11px;background:rgba(12,15,30,0.75);border-radius:9px;margin-bottom:7px;border-left:3px solid var(--gold);">
        <div style="display:flex;justify-content:space-between;font-size:11px;color:var(--gold);">
          <strong>${c.title}</strong>
          <span>${c.date}</span>
        </div>
        <div style="font-size:12px;color:#e2e8f0;margin-top:4px;">“${c.insight}”</div>
      </div>
    `).join("");
  },

  // ========== 双端核心高光：抽牌与实时 AI Copilot 提词 ==========
  async drawThreeCards() {
    this.switchPhoneTab("p-tab-explore");
    this.switchWbTab("wb-copilot");

    const deck = [...window.APP_DATA.tarotDeck].sort(() => Math.random() - 0.5);
    const labels = ["过去 · 根源", "现在 · 卡点", "未来 · 转机"];
    // 保证第3张未来牌倾向正向有希望感，更贴合陪玩情绪价值体验
    this.state.drawnCards = [
      { posLabel: labels[0], card: deck[0], isReversed: Math.random() < 0.45 },
      { posLabel: labels[1], card: deck[1], isReversed: true },
      { posLabel: labels[2], card: deck[2], isReversed: false }
    ];
    this.state.fourthCard = null;

    // 重置第4张底牌按钮状态
    document.getElementById("fourthCardInfo").innerHTML = `
      <div style="font-size:12px;font-weight:700;color:#fbcfe8;">🔒 第 4 张：对方潜意识真实底牌</div>
      <div style="font-size:11px;color:var(--text-muted);">明牌看局势，底牌看真心 · 打赏星愿水晶球即可揭晓</div>
    `;
    const unlockBtn = document.getElementById("unlockFourthBtn");
    unlockBtn.style.display = "inline-flex";

    this.renderCardSlots();
    this.pulseBridge("翻牌同步 → AI实时提词");
    await this.refreshCopilotOutput();
  },

  async setCopilotStyle(style) {
    this.state.copilotStyle = style;
    document.getElementById("styleGentleBtn").classList.toggle("active", style === "gentle");
    document.getElementById("styleDirectBtn").classList.toggle("active", style === "direct");
    if (this.state.drawnCards.length === 3) {
      await this.refreshCopilotOutput();
    }
  },

  async refreshCopilotOutput() {
    if (this.state.drawnCards.length < 3) return;
    const boss = this.getCurrentBoss();

    document.getElementById("copilotMirrorStatus").style.display = "none";
    const outArea = document.getElementById("copilotOutputArea");
    outArea.style.display = "block";

    const res = await AIEngine.generateCopilotScript(
      this.state.drawnCards,
      boss,
      this.state.selectedTopic,
      this.state.copilotStyle,
      this.state.fourthCard
    );

    document.getElementById("copilotRagBadges").innerHTML = res.ragHits
      .map(h => `<span class="tag tag-purple">${h}</span>`).join("");

    AIEngine.streamText(document.getElementById("scriptColdRead"), res.coldReadText, 12);
    AIEngine.streamText(document.getElementById("scriptReading"), res.readingText, 12);
    AIEngine.streamText(document.getElementById("scriptUpsell"), res.upsellText, 12);
    this.renderArchitectTrace();
  },

  async unlockFourthCard() {
    if (this.state.drawnCards.length < 3) {
      await this.drawThreeCards();
    }
    const usedIds = new Set(this.state.drawnCards.map(d => d.card.id));
    const remain = window.APP_DATA.tarotDeck.filter(c => !usedIds.has(c.id));
    const picked = remain[Math.floor(Math.random() * remain.length)];
    this.state.fourthCard = { card: picked, isReversed: false };

    document.getElementById("fourthCardInfo").innerHTML = `
      <div style="font-size:12.5px;font-weight:700;color:var(--gold);">
        💎 已打赏解锁底牌：${picked.icon} 【${picked.name} · 正位】(${picked.numeral})
      </div>
      <div style="font-size:11px;color:#f1f5f9;margin-top:2px;">潜意识回响：${picked.upright.keywords}</div>
    `;
    document.getElementById("unlockFourthBtn").style.display = "none";

    this.switchWbTab("wb-copilot");
    this.pulseBridge("打赏¥52 → 解锁底牌深聊");
    this.showToast(`💎 老板打赏「星愿水晶球 (¥52)」解锁底牌【${picked.name}】，右侧陪玩师锁客续单话术已实时刷新！`);
    await this.refreshCopilotOutput();
  },

  // ========== 结单自动沉淀：更新100字档案 + 生成小事件待办 + 沉淀个人专属心法 ==========
  completeOrderAndArchive() {
    if (this.state.drawnCards.length < 3) {
      this.showToast("请先抽取塔罗牌完成本局互动后再结单归档~");
      return;
    }
    const boss = this.getCurrentBoss();
    const cardSummary = this.state.drawnCards.map(d => `${d.card.name}${d.isReversed ? "逆" : "正"}`).join(" / ");
    const unlocked = Boolean(this.state.fourthCard);

    // 1. 更新老板 100 字精准档案
    boss.summary100 = `【核心关注】${this.state.selectedTopic}（本局牌阵：${cardSummary}${unlocked ? ` + 底牌${this.state.fourthCard.card.name}` : ""}）。【沟通与反馈】借助AI冷读迅速破防共鸣，已约定先稳住节奏等周末轻破冰，老板高度认同、情绪舒缓。【付费意愿】Lv.5极高（${unlocked ? "当场打赏¥52解锁潜意识底牌，高续单意向" : "互动深度高，具包时潜力"}）。`;

    // 2. 老板端沉淀一张专属灵魂签文小结卡
    const thirdCard = this.state.drawnCards[2].card;
    boss.savedCards.unshift({
      date: "刚刚 · 本局沉淀",
      title: `${cardSummary} · 专属灵魂签`,
      insight: thirdCard.upright.loveSlice.slice(0, 36) + "。"
    });

    // 3. 自动生成一条新的小事件回访待办
    window.APP_DATA.todos.eventReminders.unshift({
      id: "evt-new-" + Date.now(),
      type: "AI新增小事件回访",
      bossId: boss.id,
      bossName: boss.name,
      triggerInfo: `本局连麦捕捉：老板决定「这周日傍晚按【${thirdCard.name}】牌指引尝试发一条轻量破冰消息」`,
      suggestion: "建议周日晚 22:00 主动回访询问对方回复态度，顺势邀约下一阶段关系推进牌阵",
      done: false
    });

    // 4. 自动复盘提炼本单高光话术至塔罗师个人专属方法论库
    window.APP_DATA.methodologyStats.playbooks.unshift({
      id: "sop-new-" + Date.now(),
      title: `【个人实战复盘】${boss.astro.split("·")[0].trim()}老板 × ${this.state.drawnCards[1].card.name}冷读共情心法`,
      source: `🔒 刚刚由服务 ${boss.name} 案例自动复盘 · 存入我的专属心法库（仅本人可见）`,
      detail: `以【${this.state.drawnCards[1].card.name}】切入躯体化熬夜焦虑建立信任，再用【${thirdCard.name}】给希望托底，${unlocked ? "自然达成¥52底牌打赏解锁" : "达成下次复盘共识"}。`
    });

    this.renderAll();
    this.switchWbTab("wb-crm");
    this.switchPhoneTab("p-tab-profile");
    this.pulseBridge("结单归档 → 档案+待办+个人心法");
    this.showToast("✅ 结单完成！已自动更新老板100字档案、生成周日回访待办、发放灵魂签文卡，并将本场高光经验存入你的个人私密心法库！");
  },

  // ========== 陪玩师工作台各模块渲染与联动 ==========
  renderPreCallBrief() {
    const boss = this.getCurrentBoss();
    document.getElementById("preCallBriefCard").innerHTML = `
      <div class="section-title">
        <span>📋 接单前 10 秒记忆速览：${boss.avatar} ${boss.name}（${boss.astro} · ${boss.mbti}）</span>
        <span class="tag tag-gold">付费意愿：${boss.willingness}</span>
      </div>
      <div style="font-size:12.5px;color:#f1f5f9;margin-bottom:6px;">${boss.summary100}</div>
      <div style="font-size:11.5px;color:var(--gold);">🤝 上次达成共识：${boss.lastConsensus}</div>
    `;
  },

  renderCrmLists() {
    document.getElementById("recCountLabel").textContent = `${window.APP_DATA.recommendedPool.length}人`;
    document.getElementById("recommendedList").innerHTML = window.APP_DATA.recommendedPool.map(rec => `
      <div class="card" style="margin-bottom:8px;background:rgba(15,18,36,0.82);">
        <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:10px;flex-wrap:wrap;">
          <div style="flex:1;">
            <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
              <strong style="font-size:13.5px;">${rec.avatar} ${rec.name}</strong>
              <span class="tag tag-gold">相似度匹配 ${rec.matchScore}%</span>
              <span style="font-size:11.5px;color:var(--text-muted);">${rec.astroMbti}</span>
            </div>
            <div style="font-size:11.5px;color:var(--cyan);margin:4px 0;">📊 活跃轨迹：${rec.activeDays}</div>
            <div style="font-size:12px;color:#e2e8f0;">🔍 脱敏关注点：${rec.desensitizedNeed}</div>
            <div style="margin-top:5px;">
              ${rec.matchedSkills.map(s => `<span class="tag tag-purple">命中擅长：${s}</span>`).join("")}
            </div>
          </div>
          <button class="btn ${rec.pinged ? "btn-ghost" : "btn-purple"}" onclick="App.pingRecommendedBoss('${rec.id}')">
            ${rec.pinged ? "✓ 已滴滴触达老板端" : "✨ AI破冰 · 轻量“滴滴”"}
          </button>
        </div>
      </div>
    `).join("");

    document.getElementById("existingBossList").innerHTML = window.APP_DATA.existingBosses.map(b => `
      <div class="card ${b.id === this.state.currentBossId ? "card-gold highlight-flash" : ""}" style="margin-bottom:9px;">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:5px;flex-wrap:wrap;gap:6px;">
          <div>
            <strong style="font-size:13.5px;">${b.avatar} ${b.name}</strong>
            <span class="tag">${b.astro.split("·")[0]} · ${b.mbti}</span>
            <span class="tag tag-gold">${b.willingness}</span>
          </div>
          <button class="btn btn-ghost" style="padding:4px 10px;font-size:11.5px;" onclick="App.selectBoss('${b.id}')">
            ${b.id === this.state.currentBossId ? "🟢 当前连麦对象" : "切换为当前演示老板"}
          </button>
        </div>
        <div style="font-size:12.5px;color:#e2e8f0;line-height:1.6;">${b.summary100}</div>
      </div>
    `).join("");
  },

  async pingRecommendedBoss(recId) {
    const rec = window.APP_DATA.recommendedPool.find(r => r.id === recId);
    if (!rec) return;
    const msg = await AIEngine.generateOutreachMsg("recommend", rec, this.getCurrentBoss());
    rec.pinged = true;

    const chat = this.state.chats.find(c => c.id === "chat-xingyue");
    if (chat) {
      chat.messages.push({ from: "companion", text: `【星象赠签滴滴 → ${rec.name}】${msg}`, withInvite: true, time: "刚刚" });
      chat.unread = (chat.unread || 0) + 1;
      chat.time = "刚刚";
    }

    this.renderCrmLists();
    this.renderChatCenter();
    this.switchPhoneTab("p-tab-msg");
    this.openChatThread("chat-xingyue");
    this.renderArchitectTrace();
    this.pulseBridge("陪玩师滴滴 → 老板消息中心");
    this.showToast("💌 AI 已生成零压迫感「星象赠签式」破冰话术，并实时推送到左侧老板端的消息中心！");
  },

  renderTodos() {
    document.getElementById("eventRemindersList").innerHTML = window.APP_DATA.todos.eventReminders.map(ev => `
      <div class="card" style="margin-bottom:8px;background:rgba(15,18,36,0.84);">
        <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:10px;flex-wrap:wrap;">
          <div style="flex:1;">
            <span class="tag ${ev.type.includes("新增") ? "tag-gold" : "tag-purple"}">${ev.type}</span>
            <strong style="font-size:13px;margin-left:4px;">目标老板：${ev.bossName}</strong>
            <div style="font-size:12px;color:#f8fafc;margin-top:4px;">📌 ${ev.triggerInfo}</div>
            <div style="font-size:11.5px;color:var(--text-muted);margin-top:3px;">💡 回访策略：${ev.suggestion}</div>
          </div>
          <button class="btn ${ev.done ? "btn-ghost" : "btn-gold"}" onclick="App.triggerTodoOutreach('${ev.id}')">
            ${ev.done ? "✓ 已发回访消息" : "💌 AI 拟稿主动回访"}
          </button>
        </div>
      </div>
    `).join("");

    document.getElementById("todayScheduleList").innerHTML = window.APP_DATA.todos.todaySchedule.map(s => `
      <div class="card" style="margin-bottom:8px;">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
          <strong style="color:var(--gold);font-size:13.5px;">⏰ 今日 ${s.time} · ${s.bossName}</strong>
          <span class="tag tag-emerald">待服务预约</span>
        </div>
        <div style="font-size:12px;margin-bottom:3px;"><strong>1. 核心关注点：</strong>${s.focus}</div>
        <div style="font-size:12px;margin-bottom:3px;color:#cbd5e1;"><strong>2. 之前聊到程度与共识：</strong>${s.consensus}</div>
        <div style="font-size:12px;color:#fbcfe8;"><strong>3. 今日接下来重点关注：</strong>${s.nextKeyPoints}</div>
      </div>
    `).join("");
  },

  async triggerTodoOutreach(evtId) {
    const ev = window.APP_DATA.todos.eventReminders.find(e => e.id === evtId);
    if (!ev) return;
    const msg = await AIEngine.generateOutreachMsg("todo", ev, this.getCurrentBoss());
    ev.done = true;

    const chat = this.state.chats.find(c => c.id === "chat-xingyue");
    if (chat) {
      chat.messages.push({ from: "companion", text: msg, withInvite: true, time: "刚刚" });
      chat.unread = (chat.unread || 0) + 1;
      chat.time = "刚刚";
    }

    this.renderTodos();
    this.renderChatCenter();
    this.switchPhoneTab("p-tab-msg");
    this.openChatThread("chat-xingyue");
    this.renderArchitectTrace();
    this.pulseBridge("小事件回访 → 老板消息中心");
    this.showToast(`🔔 已根据小事件提醒向【${ev.bossName}】发送专属关怀回访，左侧老板消息中心已同步收到！`);
  },

  renderKnowledgeBase() {
    const list = window.APP_DATA.knowledgeBase.filter(item =>
      this.state.kbFilter === "ALL" || item.category === this.state.kbFilter
    );
    document.getElementById("kbCardsContainer").innerHTML = list.map(k => `
      <div class="card" style="margin-bottom:8px;">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px;">
          <div>
            <span class="tag tag-gold">${k.category}</span>
            <strong style="font-size:13px;">${k.title}</strong>
          </div>
          <span style="font-size:11px;color:var(--text-muted);">RAG 命中 ${k.hitCount} 次</span>
        </div>
        <div style="font-size:12px;color:#cbd5e1;margin:6px 0;">${k.content}</div>
        <div>${k.tags.map(t => `<span class="tag">${t}</span>`).join("")}</div>
      </div>
    `).join("");
  },

  quickAskKb(q) {
    document.getElementById("kbHelperInput").value = q;
    this.askKbHelper();
  },

  async askKbHelper() {
    const inp = document.getElementById("kbHelperInput");
    const q = inp.value.trim();
    if (!q) return;
    const box = document.getElementById("kbHelperAnswer");
    box.style.display = "block";
    box.textContent = "AI 知识助手检索 RAG 话术库中...";
    const ans = await AIEngine.askKnowledgeHelper(q, this.getCurrentBoss());
    AIEngine.streamText(box, ans, 14);
  },

  renderMethodology() {
    const stats = window.APP_DATA.methodologyStats;
    document.getElementById("methodMetricsList").innerHTML = stats.metrics.map(m => `
      <div class="metric-row">
        <div style="display:flex;justify-content:space-between;font-size:12px;">
          <span>${m.label}</span>
          <strong style="color:var(--gold);">${m.value}%</strong>
        </div>
        <div class="metric-bar-bg">
          <div class="metric-bar-fill" style="width:${m.value}%;"></div>
        </div>
      </div>
    `).join("");

    document.getElementById("sopCountBadge").textContent = `🔒 仅本人可见 · ${stats.playbooks.length} 套个人心法`;
    document.getElementById("methodPlaybooksList").innerHTML = stats.playbooks.map((p, idx) => `
      <div class="card ${idx === 0 ? "highlight-flash" : ""}" style="margin-bottom:8px;background:rgba(15,18,36,0.85);">
        <div style="font-size:13px;font-weight:700;color:var(--gold);">${p.title}</div>
        <div style="font-size:11px;color:var(--emerald);margin:3px 0;">${p.source}</div>
        <div style="font-size:12px;color:#e2e8f0;">${p.detail}</div>
      </div>
    `).join("");
  },

  // ========== 视图 03: AI 架构透视渲染 ==========
  renderArchitectTrace() {
    const t = AIEngine.lastTrace;
    document.getElementById("traceSceneTitle").textContent = `最近调用链路：${t.sceneName} (${t.timestamp})`;
    document.getElementById("traceModeBadge").textContent = t.mode;
    document.getElementById("tracePromptBox").textContent = t.systemPrompt || AIEngine.prompts.copilot;
    document.getElementById("traceRagList").innerHTML = (t.ragHits || [])
      .map(r => `<div class="tag tag-purple" style="display:block;margin-bottom:5px;padding:5px 10px;">${r}</div>`).join("");
    document.getElementById("traceMemoryBox").textContent = t.memoryInjected || this.getCurrentBoss().summary100;

    const ev = t.evalScores;
    document.getElementById("traceEvalBox").innerHTML = `
      <div class="metric-row">
        <div style="display:flex;justify-content:space-between;font-size:12px;"><span>共情贴合度（反巴纳姆万金油套话）</span><strong>${ev.empathy}/100</strong></div>
        <div class="metric-bar-bg"><div class="metric-bar-fill" style="width:${ev.empathy}%;"></div></div>
      </div>
      <div class="metric-row">
        <div style="display:flex;justify-content:space-between;font-size:12px;"><span>连麦口播自然度（反 AI 说明书爹味）</span><strong>${ev.oralNaturalness}/100</strong></div>
        <div class="metric-bar-bg"><div class="metric-bar-fill" style="width:${ev.oralNaturalness}%;"></div></div>
      </div>
      <div class="metric-row">
        <div style="display:flex;justify-content:space-between;font-size:12px;"><span>结构化牌义与画像耦合度 (RAG Grounding)</span><strong>${ev.ragGrounding}/100</strong></div>
        <div class="metric-bar-bg"><div class="metric-bar-fill" style="width:${ev.ragGrounding}%;"></div></div>
      </div>
      <div style="margin-top:8px;font-size:12px;color:var(--emerald);font-weight:600;">🛡️ 合规与伦理风控校验：${ev.safetyCompliance}</div>
    `;
  },

  // ========== 面试一键演示剧本 ==========
  async runStoryboard(step) {
    this.switchGlobalView("view-stage");
    if (step === 1) {
      this.switchPhoneTab("p-tab-ai");
      this.switchWbTab("wb-crm");
      this.quickFillTreehole("断联12天的前女友昨晚突然赞了我朋友圈，她到底怎么想的？");
    } else if (step === 2) {
      await this.drawThreeCards();
      this.showToast("🔮 阶段②演示：左侧老板抽出3张牌，右侧陪玩师已实时生成「冷读共情 + 白话解牌 + 促单钩子」三段式提词！");
    } else if (step === 3) {
      await this.unlockFourthCard();
    } else if (step === 4) {
      if (this.state.drawnCards.length < 3) {
        await this.drawThreeCards();
      }
      this.completeOrderAndArchive();
    }
  },

  jumpToTodos() {
    this.switchGlobalView("view-stage");
    this.switchWbTab("wb-todos");
  },

  // ========== API 配置弹窗逻辑 ==========
  openApiModal() {
    document.getElementById("cfgBaseUrl").value = AIEngine.config.baseUrl;
    document.getElementById("cfgModel").value = AIEngine.config.model;
    document.getElementById("cfgApiKey").value = AIEngine.config.apiKey;
    document.getElementById("apiModal").classList.add("open");
  },

  closeApiModal() {
    document.getElementById("apiModal").classList.remove("open");
  },

  saveApiConfig() {
    AIEngine.saveConfig(
      document.getElementById("cfgApiKey").value,
      document.getElementById("cfgBaseUrl").value,
      document.getElementById("cfgModel").value
    );
    this.updateApiBadge();
    this.closeApiModal();
    this.showToast(AIEngine.config.apiKey ? `✅ 已连接真实大模型 (${AIEngine.config.model})` : "✅ 已启用内置免配置流式合成引擎");
  },

  clearApiConfig() {
    AIEngine.saveConfig("", "https://api.deepseek.com/v1/chat/completions", "deepseek-chat");
    this.updateApiBadge();
    this.closeApiModal();
    this.showToast("已切换回内置免配置动态流式演示模式");
  },

  updateApiBadge() {
    const hasKey = Boolean(AIEngine.config.apiKey);
    document.getElementById("apiStatusLabel").textContent = hasKey
      ? `已接真模型: ${AIEngine.config.model}`
      : "AI 引擎就绪 (可配API)";
  }
};

document.addEventListener("DOMContentLoaded", () => App.init());
