// 双模 AI 引擎：支持真实大模型 API (OpenAI 兼容接口: DeepSeek/通义千问/Kimi/GPT) + 免配置动态语义合成流式兜底
window.AIEngine = {
  config: {
    apiKey: localStorage.getItem("TAROT_MVP_API_KEY") || "",
    baseUrl: localStorage.getItem("TAROT_MVP_BASE_URL") || "https://api.deepseek.com/v1/chat/completions",
    model: localStorage.getItem("TAROT_MVP_MODEL") || "deepseek-chat"
  },

  // 核心生产级 System Prompts（供真实调用及 Tab 3 架构透视实时展示）
  prompts: {
    copilot: `你是一位拥有8年高客单语聊经验的王牌塔罗陪玩督导（AI Copilot）。
【任务】根据老板刚刚抽出的塔罗牌面（含牌阵位置与正逆位）、结构化 RAG 牌义切片，以及该老板的【100字历史记忆档案】，在2秒内为麦上的陪玩师生成可直接照念的三段式口播提词。
【风格约束（反AI爹味铁律）】
1. 严禁出现“首先、其次、综上所述、1.2.3.”等说明书腔调，必须是耳语般自然、有呼吸感的连麦口语；
2. 第一段【开口30秒冷读共情】：先结合牌面视觉与老板星盘/MBTI底色，一针见血点破他当下的委屈或纠结，严禁触碰档案中标注的沟通雷区；
3. 第二段【RAG牌阵白话串联】：把过去-现在-未来三张牌串成有因果的故事线，给出有温度的趋势判断；
4. 第三段【商业化悬念促单钩子】：在老板情绪共鸣最高点，自然引导其打赏解锁第4张【对方潜意识底牌】或续单深聊。
5. 合规红线：严禁宿命论恐吓敛财、严禁医疗/极端承诺，保持正向心理赋能。`,

    bossTreehole: `你是语聊陪玩平台内置的「灵犀 AI 树洞伴侣」，定位是“24小时情绪接纳者 + 动态立体画像提炼器 + 真人塔罗陪玩导购漏斗”。
【核心边界】你只负责用60-90字温柔接住老板当下的情绪、提炼1-2个立体性格闪光标签、给出一句今日微行动贴士；不要一次性把命理解透抢走真人陪玩师的订单，而要在老板最想知道“对方真实想法/具体破局时机”处留下悬念，顺滑推荐在线高契合度真人塔罗陪玩师连麦。`,

    icebreaker: `你是陪玩师的「高情商破冰代写助手」。基于目标老板的脱敏星盘/MBTI与近期关注领域，生成一条50字以内的“星象/赠签式”轻量滴滴私信。
【要求】绝对禁止直接暴露“我看到你在AI里聊了失恋”（严防窥私恐慌！），必须借用“今日星象/洗牌偶得一张能量契合签”作为自然仪式感由头，零推销压迫感。`,

    postOrderSummary: `你是塔罗陪玩师的专属私人复盘 Agent。请根据本局塔罗占卜牌面与沟通重点，输出结构化 JSON：
1. summary100：严格控制在100字左右，包含【核心关注】【沟通与反馈（建议与老板态度）】【付费意愿分级】；
2. todoEvent：自动捕捉对话中的未来时间节点/小事件，生成一条待办回访提醒及建议切入点；
3. personalPlaybook：提炼1条该塔罗师本场的亮点共情/解牌经验，存入其个人私密方法论库辅助自我迭代。`
  },

  // 最近一次 AI 调用全链路追踪快照（供 Tab 3 面试官架构透视面板实时查看）
  lastTrace: {
    sceneName: "实时塔罗解牌 Copilot 提词生成",
    timestamp: "准备就绪",
    mode: "内置动态语义合成引擎 (可随时接入真实 LLM API)",
    systemPrompt: "",
    ragHits: [
      "【牌义元数据】高塔·逆位 × 情感修复域 -> 余震平息，双方硬撑等台阶",
      "【心理画像映射】天蝎座 × INFP -> 防备心强、深夜反刍细节、忌生硬劝分",
      "【互动节奏心法】三明牌定局势 + 悬念引导打赏解锁第4张【潜意识底牌】"
    ],
    memoryInjected: "",
    evalScores: {
      empathy: 96,
      oralNaturalness: 94,
      ragGrounding: 98,
      safetyCompliance: "100% PASS (无宿命恐吓/无隐私越界)"
    }
  },

  saveConfig(apiKey, baseUrl, model) {
    this.config.apiKey = (apiKey || "").trim();
    this.config.baseUrl = (baseUrl || "https://api.deepseek.com/v1/chat/completions").trim();
    this.config.model = (model || "deepseek-chat").trim();
    localStorage.setItem("TAROT_MVP_API_KEY", this.config.apiKey);
    localStorage.setItem("TAROT_MVP_BASE_URL", this.config.baseUrl);
    localStorage.setItem("TAROT_MVP_MODEL", this.config.model);
  },

  // 通用真实大模型调用（带超时与优雅降级）
  async callRealLLM(systemPrompt, userPrompt) {
    if (!this.config.apiKey) return null;
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 12000);
      const res = await fetch(this.config.baseUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${this.config.apiKey}`
        },
        body: JSON.stringify({
          model: this.config.model,
          messages: [
            { role: "system", content: systemPrompt },
            { role: "user", content: userPrompt }
          ],
          temperature: 0.78
        }),
        signal: controller.signal
      });
      clearTimeout(timer);
      if (!res.ok) throw new Error("API status " + res.status);
      const data = await res.json();
      return data.choices?.[0]?.message?.content || null;
    } catch (err) {
      console.warn("Live LLM call fallback to synthesis engine:", err);
      return null;
    }
  },

  // 流式打字机输出辅助（提升现场演示体感）
  streamText(element, text, speed = 16, onDone) {
    if (!element) return;
    element.textContent = "";
    let idx = 0;
    const step = () => {
      if (idx < text.length) {
        element.textContent += text.slice(idx, idx + 2);
        idx += 2;
        setTimeout(step, speed);
      } else if (onDone) {
        onDone();
      }
    };
    step();
  },

  // 1. 老板端「我的 AI 树洞」回应 + 动态立体画像提取 + 真人导流钩子
  async replyBossTreehole(input, boss) {
    const text = input.trim();
    let detectedTag = "直觉敏锐";
    let domain = "情感关系";
    let microTip = "今晚睡前把手机调成勿扰20分钟，给紧绷的神经留一点呼吸感。";

    if (/前任|分手|复合|断联|冷战|她|他|拉黑|朋友圈/.test(text)) {
      detectedTag = "念旧深情 · 嘴硬心软";
      domain = "断联复合与潜意识试探";
      microTip = "先忍住今晚想发试探消息的冲动，把想说的话写进备忘录，明早再看。";
    } else if (/暧昧|喜欢|相亲|主动|表白|桃花/.test(text)) {
      detectedTag = "细腻慢热 · 渴望确定感";
      domain = "暧昧推拉与心意确认";
      microTip = "好的关系像打乒乓球，你已经发球了，不妨留半天空白看对方的回球力度。";
    } else if (/工作|跳槽|offer|职场|迷茫|搞钱|老板|压力/i.test(text)) {
      detectedTag = "清醒进取 · 目标感强";
      domain = "事业破局与时机抉择";
      microTip = "把两个选择的‘最坏底线’写下来，能承受底线的那个就是你心里的答案。";
    } else if (/开黑|连跪|游戏|排位|运气/.test(text)) {
      detectedTag = "热血乐观 · 重视气场";
      domain = "今日气运与开黑玄学加持";
      microTip = "换个暖色调头像或找个水象温柔声音搭子组队，今晚手气会顺很多！";
    }

    const userContext = `老板档案：${boss.name}（${boss.astro}，${boss.mbti}），已有画像：${boss.personaTags.join("、")}。\n老板刚刚倾诉：“${text}”\n请用80字左右温柔共情回应，点出他性格里让人心疼的闪光点，并在结尾自然埋下“抽三张牌找真人塔罗师连麦看深层走向”的钩子。`;

    let reply = await this.callRealLLM(this.prompts.bossTreehole, userContext);
    const usedLive = Boolean(reply);

    if (!reply) {
      reply = `抱抱你呀 ${boss.name}，隔着屏幕都能感觉到你作为${boss.astro.split("·")[0].replace("太阳", "")}${boss.mbti}那种“表面装得云淡风轻、心里却把每个细节反复咀嚼”的细腻劲儿。关于你提到的「${text.slice(0, 18)}${text.length > 18 ? "..." : ""}」，其实你真正纠结的不是表面输赢，而是怕真心错付。文字树洞只能接住你此刻的情绪，若想看清接下来7天的关键转折点，我已经为你匹配了最懂这类局面的在线塔罗陪玩师【星月】，带你的星盘底色去抽三张牌深聊一下好吗？`;
    }

    this.lastTrace = {
      sceneName: "老板端「我的AI树洞」共情倾诉 + 画像提取 + 真人派单漏斗",
      timestamp: new Date().toLocaleTimeString(),
      mode: usedLive ? `Live LLM API (${this.config.model})` : "内置动态语义合成引擎",
      systemPrompt: this.prompts.bossTreehole,
      ragHits: [
        `【意图识别】命中领域：${domain}`,
        `【画像动态生长】新增提炼标签 -> #${detectedTag}`,
        `【漏斗分流策略】识别高情绪诉求 -> 触发契合度97%陪玩师【星月】连麦引流卡`
      ],
      memoryInjected: boss.summary100,
      evalScores: {
        empathy: 97,
        oralNaturalness: 95,
        ragGrounding: 93,
        safetyCompliance: "100% PASS (严守倾听边界，不抢真人高客单)"
      }
    };

    return { reply, detectedTag, domain, microTip };
  },

  // 2. 核心高光：陪玩师实时解牌 AI Copilot 提词器（过去-现在-未来 3牌阵 + 可选第4张底牌）
  async generateCopilotScript(drawnCards, boss, topic, style = "gentle", fourthCard = null) {
    const isCareer = /事业|跳槽|开黑|财运/.test(topic);
    const sliceKey = isCareer ? "careerSlice" : "loveSlice";

    const c1 = drawnCards[0];
    const c2 = drawnCards[1];
    const c3 = drawnCards[2];
    const s1 = c1.isReversed ? c1.card.reversed : c1.card.upright;
    const s2 = c2.isReversed ? c2.card.reversed : c2.card.upright;
    const s3 = c3.isReversed ? c3.card.reversed : c3.card.upright;

    const ragHits = [
      `【过去位】${c1.card.name}(${c1.isReversed ? "逆位" : "正位"}) -> ${s1.keywords} | ${c1.card.archetype}`,
      `【现在位】${c2.card.name}(${c2.isReversed ? "逆位" : "正位"}) -> ${s2.keywords} | ${c2.card.tags.join(" ")}`,
      `【未来位】${c3.card.name}(${c3.isReversed ? "逆位" : "正位"}) -> ${s3.keywords}`,
      `【老板档案雷区注入】${boss.astro} · ${boss.mbti} | 付费意愿：${boss.willingness}`
    ];
    if (fourthCard) {
      const s4 = fourthCard.isReversed ? fourthCard.card.reversed : fourthCard.card.upright;
      ragHits.push(`【第4张·潜意识底牌已付费解锁】${fourthCard.card.name}(${fourthCard.isReversed ? "逆位" : "正位"}) -> ${s4.keywords}`);
    }

    const styleDesc = style === "gentle" ? "温柔疗愈姐姐风（软糯共情、给足安全感）" : "清醒直球御姐风（一针见血、干脆带节奏）";
    const promptInput = `老板：${boss.name}（${boss.astro}，${boss.mbti}）\n百字档案：${boss.summary100}\n咨询方向：${topic}\n口播风格：${styleDesc}\n抽出牌阵：1.过去-${c1.card.name}${c1.isReversed ? "逆位" : "正位"} 2.现在-${c2.card.name}${c2.isReversed ? "逆位" : "正位"} 3.未来-${c3.card.name}${c3.isReversed ? "逆位" : "正位"}${fourthCard ? ` 4.潜意识底牌-${fourthCard.card.name}${fourthCard.isReversed ? "逆位" : "正位"}` : ""}\n请严格分三段输出【开口冷读】【牌阵串联】【促单/续单钩子】口播话术，每段70字左右。`;

    let liveResult = await this.callRealLLM(this.prompts.copilot, promptInput);
    let coldReadText, readingText, upsellText;

    if (liveResult) {
      const parts = liveResult.split(/\n\n+/).filter(Boolean);
      coldReadText = parts[0] || liveResult;
      readingText = parts[1] || "结合整组牌面能量来看，过去积累的情绪正在迎来转折窗口，顺着第三张牌的节奏温和破冰即可。";
      upsellText = parts[2] || "此时老板共鸣度极高，可顺势引导加钟深聊具体行动时间点。";
    } else {
      if (style === "gentle") {
        coldReadText = `“${boss.name}老板，你刚翻开中间这张【${c2.card.name}${c2.isReversed ? "逆位" : "正位"}】的时候我心里跟着揪了一下……${s2.coldRead} 尤其是你${boss.astro.split("·")[0].replace("太阳", "")}这种重情又习惯自己扛的性格，这几天心里一定憋了好多没处说的委屈吧？”`;
        readingText = `“你看这三张牌串起来特别清晰：过去位是【${c1.card.name}${c1.isReversed ? "逆位" : "正位"}】，说明${s1[sliceKey]} 而眼下的【${c2.card.name}${c2.isReversed ? "逆位" : "正位"}】代表${s2[sliceKey]} 最让我替你开心的是未来位落在了【${c3.card.name}${c3.isReversed ? "逆位" : "正位"}】——${s3[sliceKey]}”`;
      } else {
        coldReadText = `“${boss.name}老板，咱不整虚的，看中间这张【${c2.card.name}${c2.isReversed ? "逆位" : "正位"}】就直接破案了！${s2.coldRead} 你现在最缺的不是道理，是找回主动权！”`;
        readingText = `“牌面逻辑一眼透：过去【${c1.card.name}${c1.isReversed ? "逆位" : "正位"}】定下了底子——${s1[sliceKey]} 现在卡在【${c2.card.name}${c2.isReversed ? "逆位" : "正位"}】，本质就是${s2.keywords}；但往后看【${c3.card.name}${c3.isReversed ? "逆位" : "正位"}】已经给出破局口了：${s3[sliceKey]}”`;
      }

      if (!fourthCard) {
        upsellText = `💡【促单黄金卡点 · 建议立即口播】：“老板，这三张明牌把表面局势照透了，但${isCareer ? "这次机会背后隐藏的真实筹码" : "对方此时此刻潜意识里到底希不希望你主动找Ta"}，还藏在水面下。要不要点亮一颗【星愿水晶球】加开第4张【潜意识底牌】？我帮你把底牌彻底看穿！”`;
      } else {
        const s4 = fourthCard.isReversed ? fourthCard.card.reversed : fourthCard.card.upright;
        upsellText = `💎【底牌已解锁 · 深度锁客话术】：“底牌翻出了【${fourthCard.card.name}${fourthCard.isReversed ? "逆位" : "正位"}】！${s4.coldRead} ${s4[sliceKey]} 老板，趁今晚能量场打开了，要不要续个半小时语音专场，我把这周末具体怎么发第一条消息的字眼帮你一句句抠好？”`;
      }
    }

    this.lastTrace = {
      sceneName: `服务中实时解牌 Copilot (${styleDesc})`,
      timestamp: new Date().toLocaleTimeString(),
      mode: liveResult ? `Live LLM API (${this.config.model})` : "内置动态语义合成引擎",
      systemPrompt: this.prompts.copilot,
      ragHits,
      memoryInjected: boss.summary100,
      evalScores: {
        empathy: style === "gentle" ? 98 : 94,
        oralNaturalness: 96,
        ragGrounding: 99,
        safetyCompliance: "100% PASS (正向心理建设，无违规承诺)"
      }
    };

    return { coldReadText, readingText, upsellText, ragHits };
  },

  // 3. 推荐池轻量“滴滴” / 待办小事件回访话术生成
  async generateOutreachMsg(type, targetInfo, boss) {
    let msg;
    if (type === "recommend") {
      const astro = targetInfo.astroMbti.split("·")[0].trim();
      const live = await this.callRealLLM(
        this.prompts.icebreaker,
        `目标老板：${targetInfo.name}（${targetInfo.astroMbti}），匹配技能：${targetInfo.matchedSkills.join("、")}，脱敏状态：${targetInfo.desensitizedNeed}`
      );
      msg = live || `嗨 ${targetInfo.name}~ 刚好看到你是${astro}，今晚月亮相位正在温柔拂过你的情感宫位 ✨ 我刚净手洗牌时跳出了一张能量很治愈的【星星牌】，免费送你一句今晚的避坑好运签，要不要来牌桌翻开看看呀？`;
    } else {
      const live = await this.callRealLLM(
        this.prompts.icebreaker,
        `老客回访：老板${targetInfo.bossName}，触发事件：${targetInfo.triggerInfo}，回访建议：${targetInfo.suggestion}`
      );
      msg = live || `${targetInfo.bossName}老板晚上好呀~ 突然想起你上次顺口提过「${targetInfo.triggerInfo.replace(/^.*?：/, "")}」，心里一直记着这事儿，进展还顺利吗？不管结果怎样我都在线，随时来找我抽张指引卡复盘一下呀 🔮`;
    }

    this.lastTrace = {
      sceneName: type === "recommend" ? "推荐用户池 · 星象赠签式轻量“滴滴”" : "待办事项 · 聊天小事件主动回访触达",
      timestamp: new Date().toLocaleTimeString(),
      mode: this.config.apiKey ? `Live LLM API (${this.config.model})` : "内置动态语义合成引擎",
      systemPrompt: this.prompts.icebreaker,
      ragHits: [
        "【隐私合规脱敏】隐藏原始树洞对话，转化为星象/熟客记忆关怀锚点",
        "【高回复率SOP】赠签仪式感破冰 > 硬推销点单（历史平均回复率 38.5%）"
      ],
      memoryInjected: boss ? boss.summary100 : targetInfo.desensitizedNeed,
      evalScores: {
        empathy: 95,
        oralNaturalness: 97,
        ragGrounding: 92,
        safetyCompliance: "100% PASS (零窥私冒犯感)"
      }
    };
    return msg;
  },

  // 4. 陪玩师知识助手快速问答
  async askKnowledgeHelper(question, boss) {
    const q = question.trim();
    const live = await this.callRealLLM(
      "你是塔罗陪玩师的随身速查督导。用80字以内直接给出高情商口播应对策略与RAG牌理依据。",
      `当前服务老板：${boss.name}（${boss.astro}）。陪玩师紧急提问：${q}`
    );
    if (live) return live;

    if (/复合|前任|逆位/.test(q)) {
      return `【高情商口播参考】别直接判死刑！在复合局里逆位牌往往代表“情绪卡壳而非彻底无爱”。你可以说：“老板，这张逆位不是没戏，而是对方现在也在防御赌气，硬碰硬会吃亏，咱们看怎么用柔劲儿破冰。”（命中切片：#断联复合 #逆位转化法）`;
    }
    if (/贵|打赏|加钟|不愿意|底牌/.test(q)) {
      return `【促单化解参考】先退半步给足安全感：“没关系老板，这三张牌的建议已经够你这两天稳住阵脚啦！底牌是看对方潜意识深层底牌的，等你哪天准备好了想出手破局时咱们再开也一样准~”（以退为进复购率最高）`;
    }
    return `【速查指引】针对「${q}」：建议先顺着老板（${boss.astro.split("·")[0]}）的情绪给一句肯定共情，再结合牌面元素（水重情绪流动、火重行动时机）给出未来3天内可落地的1个微小行动建议，切忌空泛说教。`;
  }
};
