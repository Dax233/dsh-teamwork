/**
 * dsh-plugin-teamwork client bundle (single file; no build step, no relative
 * require). Registers the pane-tab type + body and renders the self-built tree
 * UI described by v2/plan/TEAMWORK-VISUAL-SPEC.md (frozen visual baseline).
 *
 * Module contract (rc.3):
 *   window.__ModuleLoader__.load({ id, factory }) -> factory(require) evaluates
 *   the bundle once and returns { apply, inject, __test }.
 *   Seed modules allowed here (dsh-web-frontend qJ()): react, react/jsx-runtime,
 *   react-dom, react-dom/client, @deepseek-ai/cordis, zod, @tanstack/react-virtual,
 *   @deepseek-ai/dsh-client-store, @deepseek-ai/dsh-client-ui-slots,
 *   @deepseek-ai/dsh-client-ui-primitives, @deepseek-ai/dsh-client-ui-dockkit.
 *   This bundle requires only 'react' and '@deepseek-ai/dsh-client-store'
 *   (both optional at runtime: the store falls back to localStorage).
 *
 * Interaction coverage (ADAPTATION-TABLE §2, v1 range; U15/U16 decisions):
 *   IMPLEMENTED-T: T01 T02 T03 T04 T05 T06 T08 T09 T10 T11 T12 T13 T15 T19 T20 T21 T22 T23 T24 T25 T26 T28 T30 T31 T32 T36 T37 T38 T39 T40 T41 T42 T44 T45 T47 T48 T49 T50 T51 T52 T53 T54 T55 T56 T57 T58 T59 T61 T64 T65 T66 T67 T71 T72 T74 T75 T76 T77 T78 T79 T80 T81 T82 T83 T84 T85 T86 T87 T88 T89 T90 T91 T92 T93 T94 T95
 *   ABSENT-T: T07 T14 T16 T17 T18 T27 T29 T33 T34 T35 T43 T46 T60 T62 T63 T68 T69 T70 T73 T96
 *   Absent items render NO control and have NO data path (red line ④); the
 *   coverage test cross-checks both lists against the frozen adaptation table.
 *
 * Red lines: ③ every jump goes through openSessionSafe (sessions.list /
 * subagentCatalog pre-check + await refresh() once + try/catch + explicit toast);
 * ② only --dsw-alias-* / --dsw-radius-* / --dsw-font-family with approved
 * fallbacks (DESIGN.md), no hive/bee vocabulary; ④ no no-op controls; ⑤ the UI
 * only exists after explicit /teamwork, no polling, no background timer.
 *
 * COPIED-FROM: architecture spec (visual baseline);
 *              architecture spec §Q1-Q5/FM-1..FM-11;
 *              architecture spec §1.5.3/§1.6/§1.8;
 *              architecture spec T01-T96/U08/U09/U12/U15/U16;
 *              dsh-client-ui-subagent/src/client/index.ts:65-77 (catalog consumption,
 *              knowledge only – no import).
 * copy-date: 2026-11-19 (v2 B3)
 */
window.__ModuleLoader__.load({
  id: '@dsh-agy/dsh-plugin-teamwork',
  factory: function (require) {
    'use strict'
    var module = { exports: {} }
    var exports = module.exports

    var React = require('react')
    var storeLib = null
    try { storeLib = require('@deepseek-ai/dsh-client-store') } catch (error) { storeLib = null }

    var TAB_ID = '@dsh-agy/dsh-plugin-teamwork/tree'
    var TAB_KIND = 'teamwork-tree'
    var NS = 'dshPluginTeamwork'
    var LS_KEY = 'dsh-plugin-teamwork.tree'
    var DENSITIES = [24, 30, 38]
    var DEFAULT_DENSITY = 30
    // Parent-chain walk cap (parity with swarm resolveSessionRoot): a Session
    // tree deeper than this resolves to the 32nd ancestor, never walks forever.
    var MAX_PARENT_DEPTH = 32
    var NARROW_BREAK = 760
    var TINY_BREAK = 520
    var MID_BREAK = 1120

    // ---------------------------------------------------------------------
    // Copy (zh/en) – every user-visible string goes through t() (T87).
    // ---------------------------------------------------------------------
    var DICT = {
      zh: {
        'tab.title': 'Teamwork 树',
        'action.teamworkTree': '打开 Teamwork 树',
        'action.teamworkTree.desc': '打开/聚焦右栏 Teamwork 树（纯客户端动作，不产生聊天消息）',
        'guide.title': 'Teamwork 委托树',
        'guide.description': '查看当前会话的团队编排树',
        'app.title': 'Teamwork',
        'app.subtitle': '委托树',
        'search.placeholder': '搜索节点、角色或日期',
        'search.label': '搜索节点',
        'search.clear': '清除搜索',
        'toolbar.expand': '全部展开',
        'toolbar.collapse': '全部收起',
        'toolbar.density': '行高密度',
        'toolbar.filters': '筛选',
        'density.compact': '紧凑',
        'density.normal': '标准',
        'density.comfy': '宽松',
        'filters.runtime': '本次运行',
        'filters.agents': '代理节点',
        'filters.toplevel': '顶层委托',
        'filters.roles': '角色种类',
        'filters.mapping': '会话映射',
        'filters.source.live': '数据来自当前 DSH 会话与子代理目录；运行期新增子代理自动入树。',
        'filters.heading': '筛选',
        'filters.reset': '重置',
        'filters.mapping.group': '会话映射',
        'filters.roles.group': '角色',
        'filters.legend': '图例',
        'filters.all': '全部',
        'filters.mapped': '可跳转',
        'filters.unmapped': '未映射',
        'status.unknown': '未知',
        'status.completed': '已完成',
        'status.running': '运行中',
        'status.idle': '空闲',
        'status.live.tip': '由 sessions.list 实时 running 推导（turn 结束自动回落到已完成/空闲）',
        'verdict.clean': '通过',
        'verdict.violation': '违规/拒绝',
        'verdict.pending': '待定',
        'verdict.unknown': '未识别',
        'verdict.none': '未记录',
        'unattached.group': '未挂接',
        'unattached.noParentRecord': '无父记录',
        'unattached.parentUnresolvable': '父不可解析',
        'unattached.cycle': '父链成环',
        'detail.empty.title': '选择一个节点',
        'detail.empty.body': '在左侧树中点击任意代理，查看它的角色与会话映射。',
        'detail.empty.kbd': '键盘：↑↓ 移动，→ 展开，← 收起，Enter 选中，/ 搜索',
        'detail.close': '关闭详情',
        'filters.close': '关闭筛选',
        'detail.back': '返回',
        'detail.copy': '复制 id',
        'detail.copySession': '复制会话 id',
        'detail.openSession': '在对话中查看',
        'detail.openSession.unmappedTip': '该节点在实时会话目录中没有映射，跳转不可用',
        'detail.meta.role': '角色',
        'detail.meta.gen': '代际/轮次',
        'detail.meta.level': '层级',
        'detail.meta.parent': '父节点',
        'detail.meta.children': '子节点',
        'detail.meta.verdict': '裁决',
        'detail.meta.updated': '最近活动',
        'detail.meta.milestone': '里程碑',
        'detail.notRecorded': '未记录',
        'detail.leaf': '叶子节点，无下属委托。',
        'detail.mapping.title': '会话映射',
        'detail.mapping.live.mapped': '实时会话（可跳转）',
        'detail.mapping.live.unmapped': '实时模式未映射会话，跳转禁用。',
        'detail.mapping.parent': '父会话',
        'detail.mapping.child': '子会话',
        'detail.mapping.mode': '类型',
        'detail.current': '当前会话',
        'detail.current.tip': '当前 DSH 会话在此节点',
        'detail.children.title': '子节点',
        'detail.footer.live': '实时模式：数据来自当前 DSH 会话与 subagentCatalog。',
        'detail.nodes': '个',
        'empty.tree.title': '没有匹配的节点',
        'empty.tree.body': '当前搜索或筛选取不到结果。清除条件后可看到全部节点。',
        'empty.tree.clear': '清除搜索与筛选',
        'empty.live.title': '当前会话暂无团队记录',
        'empty.live.body': '运行 /teamwork 启动团队后，派生的子代理会实时出现在这里并可点击直达。',
        'error.subscription': '实时连接中断，已保留最后可用树',
        'error.subscription.retry': '重试连接',
        'status.nodes': '节点',
        'status.totalPrefix': '共 ',
        'status.showing': '显示',
        'status.mapped': '可跳转',
        'status.unmapped': '未映射',
        'status.liveMode': '实时',
        'status.updated': '刷新于',
        'toast.copy.ok': '已复制',
        'toast.copy.fail': '复制失败',
        'toast.unknownSession': '无法打开会话：',
        'toast.unknownSession.tail': ' 不在当前会话列表；请确认子代理会话仍在运行，或刷新后再试。',
        'toast.opened': '已跳转到该会话',
        'aria.tree': 'Teamwork 委托树',
        'aria.detail': '节点详情',
        'aria.filters': '筛选面板',
        'kbd.search': '/',
      },
      en: {
        'tab.title': 'Teamwork tree',
        'action.teamworkTree': 'Open Teamwork tree',
        'action.teamworkTree.desc': 'Open or focus the Teamwork tree pane (client action, no chat message)',
        'guide.title': 'Teamwork delegation tree',
        'guide.description': 'View this session\'s team orchestration tree',
        'app.title': 'Teamwork',
        'app.subtitle': 'delegation tree',
        'search.placeholder': 'Search nodes, roles or dates',
        'search.label': 'Search nodes',
        'search.clear': 'Clear search',
        'toolbar.expand': 'Expand all',
        'toolbar.collapse': 'Collapse all',
        'toolbar.density': 'Row density',
        'toolbar.filters': 'Filters',
        'density.compact': 'Compact',
        'density.normal': 'Normal',
        'density.comfy': 'Comfortable',
        'filters.runtime': 'This run',
        'filters.agents': 'Agent nodes',
        'filters.toplevel': 'Top-level',
        'filters.roles': 'Role kinds',
        'filters.mapping': 'Session mapping',
        'filters.source.live': 'Derived from the current DSH session + subagent catalog; new subagents join the tree automatically.',
        'filters.heading': 'Filters',
        'filters.reset': 'Reset',
        'filters.mapping.group': 'Session mapping',
        'filters.roles.group': 'Roles',
        'filters.legend': 'Legend',
        'filters.all': 'All',
        'filters.mapped': 'Navigable',
        'filters.unmapped': 'Unmapped',
        'status.unknown': 'Unknown',
        'status.completed': 'Completed',
        'status.running': 'Running',
        'status.idle': 'Idle',
        'status.live.tip': 'Derived from the live sessions.list running flag (falls back to Completed/Idle after the turn ends)',
        'verdict.clean': 'Clean',
        'verdict.violation': 'Violation',
        'verdict.pending': 'Pending',
        'verdict.unknown': 'Unrecognized',
        'verdict.none': 'Not recorded',
        'unattached.group': 'Unattached',
        'unattached.noParentRecord': 'No parent record',
        'unattached.parentUnresolvable': 'Parent unresolvable',
        'unattached.cycle': 'Parent chain cycle',
        'detail.empty.title': 'Select a node',
        'detail.empty.body': 'Click any agent in the tree to inspect its role and session mapping.',
        'detail.empty.kbd': 'Keyboard: arrows move, right expands, left collapses, Enter selects, / searches',
        'detail.close': 'Close details',
        'filters.close': 'Close filters',
        'detail.back': 'Back',
        'detail.copy': 'Copy id',
        'detail.copySession': 'Copy session id',
        'detail.openSession': 'Open conversation',
        'detail.openSession.unmappedTip': 'This node has no mapping in the live session catalog; navigation is disabled',
        'detail.meta.role': 'Role',
        'detail.meta.gen': 'Generation / retry',
        'detail.meta.level': 'Level',
        'detail.meta.parent': 'Parent',
        'detail.meta.children': 'Children',
        'detail.meta.verdict': 'Verdict',
        'detail.meta.updated': 'Last activity',
        'detail.meta.milestone': 'Milestone',
        'detail.notRecorded': 'Not recorded',
        'detail.leaf': 'Leaf node, no child delegations.',
        'detail.mapping.title': 'Session mapping',
        'detail.mapping.live.mapped': 'Live session (navigable)',
        'detail.mapping.live.unmapped': 'No mapping in the live session catalog; navigation disabled.',
        'detail.mapping.parent': 'Parent session',
        'detail.mapping.child': 'Child session',
        'detail.mapping.mode': 'Mode',
        'detail.current': 'Current session',
        'detail.current.tip': 'The current DSH session is this node',
        'detail.children.title': 'Children',
        'detail.footer.live': 'Live mode: data comes from the current DSH session + subagentCatalog.',
        'detail.nodes': 'nodes',
        'empty.tree.title': 'No matching nodes',
        'empty.tree.body': 'The current search or filters return nothing. Clear them to see all nodes.',
        'empty.tree.clear': 'Clear search and filters',
        'empty.live.title': 'No team records in this session',
        'empty.live.body': 'Run /teamwork to start a team; spawned subagents appear here in real time and can be opened directly.',
        'error.subscription': 'Live connection interrupted; keeping the last good tree',
        'error.subscription.retry': 'Retry',
        'status.nodes': 'nodes',
        'status.totalPrefix': 'of ',
        'status.showing': 'showing',
        'status.mapped': 'navigable',
        'status.unmapped': 'unmapped',
        'status.liveMode': 'Live',
        'status.updated': 'updated',
        'toast.copy.ok': 'Copied',
        'toast.copy.fail': 'Copy failed',
        'toast.unknownSession': 'Cannot open session: ',
        'toast.unknownSession.tail': ' is not in the current session list; check that the subagent session is still running, or refresh and retry.',
        'toast.opened': 'Jumped to the session',
        'aria.tree': 'Teamwork delegation tree',
        'aria.detail': 'Node details',
        'aria.filters': 'Filter panel',
        'kbd.search': '/',
      },
    }

    function translate(lang, key) {
      var table = DICT[lang] || DICT.zh
      var value = table[key]
      return value === undefined ? (DICT.zh[key] !== undefined ? DICT.zh[key] : key) : value
    }

    function languageOf(props) {
      var lang = props && typeof props.lang === 'string' ? props.lang : null
      if (lang === 'zh' || lang === 'en') return lang
      try {
        var doc = typeof document !== 'undefined' ? document : null
        var htmlLang = doc && doc.documentElement ? String(doc.documentElement.getAttribute('lang') || '').toLowerCase() : ''
        if (htmlLang.indexOf('en') === 0) return 'en'
      } catch (error) { /* ignore */ }
      return 'zh'
    }

    function makeT(props) {
      if (props && typeof props.t === 'function') return function (key) { return props.t(key) }
      var lang = languageOf(props)
      return function (key) { return translate(lang, key) }
    }


    // ---------------------------------------------------------------------
    // Stylesheet (inlined; no relative require). Only --dsw-alias-* /
    // --dsw-radius-* / --dsw-font-family tokens are consumed; fallbacks equal
    // the frozen palette in TEAMWORK-VISUAL-SPEC §3.1/§3.2 and are recorded in
    // assets/ui/DESIGN.md. No hive/bee vocabulary anywhere (red line ②).
    // ---------------------------------------------------------------------
    var STYLE_ID = 'dsh-plugin-teamwork-styles'
    var CSS = [
      '.tw-root{position:relative;display:flex;flex-direction:column;height:100%;width:100%;min-height:0;min-width:0;overflow:hidden;',
      '--tw-bg-app:var(--dsw-alias-bg-base,rgb(245,246,248));',
      '--tw-bg-panel:var(--dsw-alias-bg-layer-1,rgb(255,255,255));',
      '--tw-bg-subtle:var(--dsw-alias-bg-layer-2,rgb(248,249,251));',
      '--tw-bg-inset:var(--dsw-alias-bg-layer-3,rgb(238,240,244));',
      '--tw-bg-elev:var(--dsw-alias-bg-layer-1,rgb(255,255,255));',
      '--tw-bg-hover:var(--dsw-alias-interactive-bg-hover,rgba(16,24,40,.052));',
      '--tw-bg-pressed:var(--dsw-alias-interactive-bg-active,rgba(16,24,40,.085));',
      '--tw-bg-selected:var(--dsw-alias-bg-multi-select,rgba(63,90,168,.082));',
      '--tw-border-l1:var(--dsw-alias-border-l1,rgba(15,23,42,.075));',
      '--tw-border-l2:var(--dsw-alias-border-l2,rgba(15,23,42,.13));',
      '--tw-border-l3:var(--dsw-alias-border-l3,rgba(15,23,42,.2));',
      '--tw-guide:var(--dsw-alias-border-l2,rgb(212,217,225));',
      '--tw-text:var(--dsw-alias-label-primary,rgb(23,28,36));',
      '--tw-text-secondary:var(--dsw-alias-label-secondary,rgb(89,97,110));',
      '--tw-text-tertiary:var(--dsw-alias-label-tertiary,rgb(95,102,114));',
      '--tw-text-disabled:var(--dsw-alias-label-dimmed,rgb(154,161,171));',
      '--tw-accent:var(--dsw-alias-link,rgb(63,90,168));',
      '--tw-accent-soft:rgba(63,90,168,.09);',
      '--tw-accent-line:rgba(63,90,168,.4);',
      '--tw-accent-contrast:rgb(255,255,255);',
      '--tw-success:var(--dsw-alias-state-success-primary,rgb(43,112,73));',
      '--tw-success-soft:rgba(43,112,73,.12);',
      '--tw-warn:var(--dsw-alias-state-warn-primary,rgb(132,97,20));',
      '--tw-warn-soft:rgba(132,97,20,.13);',
      '--tw-error:var(--dsw-alias-state-error-primary,rgb(168,71,64));',
      '--tw-error-soft:rgba(168,71,64,.12);',
      '--tw-idle:var(--dsw-alias-state-idle-primary,rgb(147,154,164));',
      '--tw-idle-soft:rgba(147,154,164,.16);',
      '--tw-mark:rgb(219,228,248);',
      '--tw-tooltip-bg:rgb(35,38,43);--tw-tooltip-text:rgb(242,244,247);',
      '--tw-font:var(--dsw-font-family,-apple-system,BlinkMacSystemFont,"Segoe UI","PingFang SC","Microsoft YaHei","Noto Sans SC",sans-serif);',
      'font-family:var(--tw-font);font-size:12.5px;line-height:1.45;color:var(--tw-text);background:var(--tw-bg-app);',
      '}',
      '.tw-root *, .tw-root *::before, .tw-root *::after{box-sizing:border-box}',
      '.tw-root button{font:inherit;color:inherit;background:none;border:0;padding:0;margin:0}',
      ':where(.tw-root) button{font:inherit;color:inherit;background:none;border:0;padding:0;margin:0;cursor:pointer;text-align:left;display:inline-flex;align-items:center;justify-content:center;gap:4px;min-width:0;max-width:100%;white-space:nowrap;line-height:1.2;appearance:none}',
      ':where(.tw-root) button svg,:where(.tw-root) svg{display:block;flex:none}',
      ':where(.tw-root) button svg{width:14px;height:14px}',
      '.tw-header{flex:none;height:48px;display:flex;align-items:center;gap:8px;padding:0 12px;border-bottom:1px solid var(--tw-border-l1);background:var(--tw-bg-panel);min-width:0}',
      '.tw-brand{display:flex;align-items:center;gap:8px;flex:1 1 auto;min-width:0;overflow:hidden}',
      '.tw-brand-mark{flex:none;width:16px;height:16px;color:var(--tw-accent)}',
      '.tw-brand-name{font-size:13.5px;font-weight:600;white-space:nowrap}',
      '.tw-brand-sub{font-size:11.5px;color:var(--tw-text-tertiary);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
      '.tw-body{flex:1 1 auto;min-height:0;display:flex;overflow:hidden;position:relative}',
      '.tw-filters{flex:none;width:248px;min-width:0;overflow-y:auto;overflow-x:hidden;border-right:1px solid var(--tw-border-l1);background:var(--tw-bg-panel);padding:10px 12px;display:flex;flex-direction:column;gap:12px}',
      '.tw-treecol{flex:1 1 auto;min-width:0;display:flex;flex-direction:column;overflow:hidden}',
      '.tw-toolbar{flex:none;height:44px;display:flex;align-items:center;gap:6px;padding:0 8px;background:var(--tw-bg-app);border-bottom:1px solid var(--tw-border-l1);min-width:0}',
      '.tw-searchwrap{position:relative;flex:1 1 auto;min-width:0;display:flex;align-items:center}',
      '.tw-search{width:100%;min-width:0;height:28px;padding:0 26px 0 26px;border-radius:6px;border:1px solid var(--tw-border-l2);background:var(--tw-bg-panel);color:var(--tw-text);font:inherit;font-size:11.5px;outline:none}',
      '.tw-search:focus{border-color:var(--tw-accent-line);box-shadow:0 0 0 3px var(--tw-accent-soft)}',
      '.tw-search-ico{position:absolute;left:8px;width:14px;height:14px;color:var(--tw-text-tertiary);pointer-events:none}',
      '.tw-search-kbd{position:absolute;right:7px;font-size:9.5px;color:var(--tw-text-tertiary);border:1px solid var(--tw-border-l1);border-radius:3px;padding:0 3px;line-height:13px}',
      '.tw-search-clear{position:absolute;right:5px;width:18px;height:18px;border-radius:4px;cursor:pointer;color:var(--tw-text-tertiary);display:flex;align-items:center;justify-content:center;font-size:13px}',
      '.tw-search-clear:hover{background:var(--tw-bg-hover);color:var(--tw-text)}',
      '.tw-iconbtn{flex:none;width:28px;height:28px;border-radius:6px;display:inline-flex;align-items:center;justify-content:center;cursor:pointer;color:var(--tw-text-secondary);position:relative}',
      '.tw-iconbtn:hover{background:var(--tw-bg-hover);color:var(--tw-text)}',
      '.tw-iconbtn:focus-visible{outline:2px solid var(--tw-accent);outline-offset:1px}',
      '.tw-iconbtn svg{width:14px;height:14px}',
      '.tw-badge-count{position:absolute;top:-2px;right:-2px;min-width:13px;height:13px;border-radius:7px;background:var(--tw-accent);color:var(--tw-accent-contrast);font-size:8.5px;line-height:13px;text-align:center;padding:0 3px}',
      '.tw-density{display:flex;flex:none;background:var(--tw-bg-inset);border-radius:6px;padding:2px;gap:2px}',
      '.tw-density button{height:22px;padding:0 6px;border-radius:4px;font-size:10.5px;color:var(--tw-text-secondary);cursor:pointer}',
      '.tw-density button[aria-pressed="true"]{background:var(--tw-bg-elev);color:var(--tw-text);box-shadow:inset 0 0 0 1px var(--tw-border-l2)}',
      '.tw-tree-scroll{flex:1 1 auto;min-height:0;overflow-y:auto;overflow-x:hidden;scrollbar-gutter:stable;position:relative}',
      '.tw-tree{padding:4px 0 12px 0}',
      '.tw-row{display:flex;align-items:center;height:var(--tw-row-h,30px);min-width:0;padding:0 4px 0 4px;border-radius:4px;cursor:pointer;position:relative;outline:none;color:inherit;contain:layout paint}',
      '.tw-row:hover{background:var(--tw-bg-hover)}',
      '.tw-row:focus-visible{outline:2px solid var(--tw-accent);outline-offset:-2px}',
      '.tw-row[aria-selected="true"]{background:var(--tw-bg-selected)}',
      '.tw-row[aria-selected="true"]::before{content:"";position:absolute;left:0;top:3px;bottom:3px;width:2px;background:var(--tw-accent);border-radius:2px}',
      '.tw-indent{flex:none;width:18px;align-self:stretch;position:relative}',
      '.tw-indent::before{content:"";position:absolute;left:8px;top:0;bottom:0;width:1px;background:var(--tw-guide)}',
      '.tw-indent.tw-elbow::after{content:"";position:absolute;left:8px;top:50%;width:10px;border-top:1px solid var(--tw-guide)}',
      '.tw-indent.tw-heur::after{border-top-style:dashed}',
      '.tw-chev{flex:none;width:16px;height:16px;display:flex;align-items:center;justify-content:center;color:var(--tw-text-tertiary);cursor:pointer;border-radius:3px}',
      '.tw-chev:hover{color:var(--tw-text);background:var(--tw-bg-hover)}',
      '.tw-chev svg{width:11px;height:11px;transition:transform 120ms cubic-bezier(.2,.7,.2,1)}',
      '.tw-chev[aria-expanded="true"] svg{transform:rotate(90deg)}',
      '.tw-chev-empty{cursor:default}',
      '.tw-statusdot{flex:none;width:14px;height:14px;display:flex;align-items:center;justify-content:center}',
      '.tw-statusdot i{display:block;width:6px;height:6px;border-radius:50%}',
      '.tw-statusdot[data-live-state="running"] i{animation:tw-breathe 1.2s ease-in-out infinite}',
      '.tw-statusdot-alt{margin-left:2px}',
      '.tw-statusdot-alt i{width:5px;height:5px;opacity:.75}',
      '.tw-statusdot-neutral i{opacity:.55}',
      '.tw-rowstate{flex:none;font-size:10px;line-height:14px;color:var(--tw-text-tertiary);white-space:nowrap}',
      '.tw-rowstate[data-state="running"]{color:var(--tw-success)}',
      '.tw-name{flex:1 1 auto;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-size:12.5px;color:var(--tw-text)}',
      '[data-density="24"] .tw-name{font-size:12px}',
      '[data-density="30"] .tw-name{font-size:12.5px}',
      '[data-density="38"] .tw-name{font-size:13px}',
      '.tw-name.tw-strong{font-weight:600}',
      '.tw-row[data-context="true"] .tw-name{color:var(--tw-text-secondary);font-weight:400}',
      '.tw-row[data-current="true"] .tw-name{color:var(--tw-accent)}',
      '.tw-current-badge{flex:none;font-size:9px;line-height:15px;height:15px;padding:0 4px;border-radius:3px;background:var(--tw-accent-soft);color:var(--tw-accent);margin-left:4px;white-space:nowrap;max-width:76px;overflow:hidden;text-overflow:ellipsis}',
      '.tw-chip{display:inline-flex;align-items:center;gap:3px;height:16px;padding:0 4px;border-radius:3px;background:var(--tw-bg-inset);color:var(--tw-text-secondary);font-size:9.5px;white-space:nowrap}',
      '.tw-gen{flex:none;margin-left:4px}',
      '.tw-count{flex:none;min-width:16px;text-align:right;font-size:10.5px;color:var(--tw-text-tertiary);font-variant-numeric:tabular-nums;margin-left:4px}',
      '.tw-slot{flex:none;width:18px;height:100%;display:flex;align-items:center;justify-content:center;margin-left:2px}',
      '.tw-slot-bar{width:3px;height:10px;border-radius:1px;background:var(--tw-accent)}',
      '.tw-slot-none{color:var(--tw-idle);font-size:11px}',
      '.tw-slot-open{color:var(--tw-accent);font-size:10.5px;opacity:0}',
      '.tw-row:hover .tw-slot-open,.tw-row:focus-visible .tw-slot-open,.tw-row[aria-selected="true"] .tw-slot-open{opacity:1}',
      '.tw-row:hover .tw-slot-bar,.tw-row:focus-visible .tw-slot-bar,.tw-row[aria-selected="true"] .tw-slot-bar{display:none}',
      '.tw-mark{background:var(--tw-mark);color:var(--tw-accent);border-radius:2px;padding:0 1px}',
      '.tw-group-head{display:flex;align-items:center;gap:6px;height:30px;padding:0 8px;color:var(--tw-text-tertiary);font-size:10.5px;font-weight:600;border-top:1px solid var(--tw-border-l1);margin-top:4px}',
      '.tw-detail{flex:none;width:440px;min-width:0;border-left:1px solid var(--tw-border-l1);background:var(--tw-bg-panel);display:flex;flex-direction:column;overflow:hidden}',
      '.tw-detail-empty{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;padding:24px;text-align:center;color:var(--tw-text-tertiary)}',
      '.tw-detail-empty h3{margin:4px 0 0;font-size:13px;font-weight:600;color:var(--tw-text-secondary)}',
      '.tw-detail-empty p{margin:0;font-size:11.5px;max-width:280px}',
      '.tw-detail-empty .tw-kbd-hint{margin-top:10px;font-size:10.5px}',
      '.tw-detail-head{flex:none;padding:10px 12px 8px;border-bottom:1px solid var(--tw-border-l1);min-width:0}',
      '.tw-detail-titleline{display:flex;align-items:flex-start;gap:6px;min-width:0}',
      '.tw-detail-title{flex:1 1 auto;min-width:0;font-size:15px;font-weight:600;line-height:1.35;word-break:break-word}',
      '.tw-detail-actions{display:flex;gap:4px;flex:none}',
      '.tw-breadcrumb{display:flex;flex-wrap:wrap;align-items:center;gap:2px;margin-top:4px;font-size:11px;color:var(--tw-text-tertiary);min-width:0}',
      '.tw-breadcrumb button{font-size:11px;color:var(--tw-text-secondary);cursor:pointer;border-radius:3px;padding:0 2px}',
      '.tw-breadcrumb button:hover{color:var(--tw-accent);background:var(--tw-bg-hover)}',
      '.tw-chips{display:flex;flex-wrap:wrap;gap:4px;margin-top:6px}',
      '.tw-chip-mode,.tw-chip-role,.tw-chip-gen,.tw-chip-current{height:20px;padding:0 6px;border-radius:4px;font-size:10.5px;display:inline-flex;align-items:center;gap:3px}',
      '.tw-chip-live{display:inline-flex;align-items:center;gap:4px;border-color:transparent}',
      '.tw-live-dot{width:6px;height:6px;border-radius:50%;background:var(--tw-text-tertiary);flex:none}',
      '.tw-chip-live[data-state="running"]{background:var(--tw-success-soft);color:var(--tw-success)}',
      '.tw-chip-live[data-state="running"] .tw-live-dot{background:var(--tw-success);animation:tw-breathe 1.2s ease-in-out infinite}',
      '.tw-chip-live[data-state="done"] .tw-live-dot{background:var(--tw-success)}',
      '.tw-chip-live-unknown{background:transparent;color:var(--tw-text-tertiary);border-style:dashed}',
      '.tw-statusdot-unknown i{opacity:.5}',
      '.tw-rowstate[data-state="unknown"]{color:var(--tw-text-tertiary)}',
      '@keyframes tw-breathe{0%,100%{opacity:.45}50%{opacity:1}}',
      '.tw-chip-mode[data-state="success"]{background:var(--tw-accent-soft);color:var(--tw-accent)}',
      '.tw-chip-mode[data-state="idle"]{background:var(--tw-idle-soft);color:var(--tw-text-secondary)}',
      '.tw-chip-role,.tw-chip-gen{background:var(--tw-bg-inset);color:var(--tw-text-secondary)}',
      '.tw-chip-current{background:var(--tw-accent-soft);color:var(--tw-accent)}',
      '.tw-detail-buttons{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px;min-width:0}',
      '.tw-detail-buttons button{flex:0 0 auto;white-space:nowrap}',
      '.tw-btn{height:30px;padding:0 10px;border-radius:6px;font-size:11.5px;font-weight:500;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;gap:4px;border:0;white-space:nowrap;flex:0 0 auto}',
      '.tw-btn-primary{background:var(--tw-accent);color:var(--tw-accent-contrast)}',
      '.tw-btn-primary:hover{filter:brightness(.92)}',
      '.tw-btn-primary:disabled{background:var(--tw-bg-inset);color:var(--tw-text-disabled);cursor:not-allowed;filter:none;box-shadow:inset 0 0 0 1px var(--tw-border-l1)}',
      '.tw-btn-secondary{height:28px;background:var(--tw-bg-panel);color:var(--tw-text-secondary);box-shadow:inset 0 0 0 1px var(--tw-border-l2)}',
      '.tw-btn-secondary:hover{background:var(--tw-bg-hover);color:var(--tw-text)}',
      '.tw-textbtn{font-size:11px;color:var(--tw-accent);cursor:pointer;border-radius:3px;padding:1px 2px}',
      '.tw-textbtn:hover{text-decoration:underline;text-underline-offset:2px}',
      '.tw-textbtn:disabled{color:var(--tw-text-disabled);cursor:default;text-decoration:none}',
      '.tw-detail-scroll{flex:1 1 auto;min-height:0;overflow-y:auto;overflow-x:hidden;padding:10px 12px 16px;display:flex;flex-direction:column;gap:12px}',
      '.tw-section-title{display:flex;align-items:center;justify-content:space-between;gap:6px;font-size:10.5px;font-weight:600;letter-spacing:.015em;color:var(--tw-text-tertiary);margin-bottom:4px}',
      '.tw-defs{display:grid;grid-template-columns:76px minmax(0,1fr);gap:3px 8px;font-size:11.5px;margin:0}',
      '.tw-defs dt{color:var(--tw-text-tertiary);white-space:nowrap}',
      '.tw-defs dd{margin:0;min-width:0;color:var(--tw-text);word-break:break-word}',
      '.tw-defs dd button{font-size:11.5px;color:var(--tw-accent);cursor:pointer;text-align:left}',
      '.tw-box{border:1px solid var(--tw-border-l1);border-radius:6px;background:var(--tw-bg-subtle);padding:8px;font-size:11.5px;color:var(--tw-text-secondary)}',
      '.tw-box strong{color:var(--tw-text);font-weight:600}',
      '.tw-children{max-height:196px;overflow-y:auto;overflow-x:hidden;display:flex;flex-direction:column;gap:1px}',
      '.tw-child{display:flex;align-items:center;gap:6px;height:24px;padding:0 4px;border-radius:4px;cursor:pointer;font-size:11.5px;min-width:0;color:var(--tw-text-secondary);text-align:left}',
      '.tw-child:hover{background:var(--tw-bg-hover);color:var(--tw-text)}',
      '.tw-child .tw-child-name{flex:1 1 auto;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
      '.tw-detail-foot{flex:none;border-top:1px solid var(--tw-border-l1);padding:6px 12px;font-size:10px;color:var(--tw-text-tertiary);line-height:1.5}',
      '.tw-emptytree,.tw-errtree{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;padding:24px;text-align:center;color:var(--tw-text-tertiary)}',
      '.tw-emptytree h3,.tw-errtree h3{margin:2px 0 0;font-size:13px;font-weight:600;color:var(--tw-text)}',
      '.tw-emptytree p,.tw-errtree p{margin:0;font-size:11.5px;max-width:320px}',
      '.tw-emptytree svg,.tw-errtree svg{width:26px;height:26px;color:var(--tw-text-tertiary)}',
      '.tw-errtree[data-kind="error"] svg{color:var(--tw-error)}',
      '.tw-statusbar{flex:none;height:26px;display:flex;align-items:center;gap:10px;padding:0 10px;border-top:1px solid var(--tw-border-l1);background:var(--tw-bg-panel);font-size:10.5px;color:var(--tw-text-tertiary);white-space:nowrap;overflow:hidden;min-width:0}',
      '.tw-statusbar .tw-strong{color:var(--tw-text-secondary);font-variant-numeric:tabular-nums}',
      '.tw-statusbar .tw-spacer{flex:1 1 auto}',
      '.tw-fpanel{flex:1;display:flex;flex-direction:column;min-height:0;overflow:hidden}',
      '.tw-filters-head{display:flex;align-items:center;justify-content:space-between;gap:6px}',
      '.tw-filters-title{font-size:10.5px;font-weight:600;letter-spacing:.015em;color:var(--tw-text-tertiary)}',
      '.tw-defs-mini{display:flex;flex-direction:column;gap:2px;font-size:11px;color:var(--tw-text-secondary)}',
      '.tw-defs-mini div{display:flex;justify-content:space-between;gap:8px}',
      '.tw-defs-mini b{font-weight:500;color:var(--tw-text);font-variant-numeric:tabular-nums}',
      '.tw-seg{display:flex;background:var(--tw-bg-inset);border-radius:6px;padding:2px;gap:2px;flex-wrap:wrap}',
      '.tw-seg button{flex:1 1 auto;min-width:0;height:22px;padding:0 4px;border-radius:4px;font-size:10.5px;color:var(--tw-text-secondary);cursor:pointer;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
      '.tw-seg button[aria-pressed="true"]{background:var(--tw-bg-elev);color:var(--tw-text);box-shadow:inset 0 0 0 1px var(--tw-border-l2);font-weight:500}',
      '.tw-rolelist{max-height:118px;overflow-y:auto;overflow-x:hidden;display:flex;flex-direction:column;gap:1px}',
      '.tw-role{display:flex;align-items:center;gap:6px;height:22px;padding:0 2px;border-radius:4px;cursor:pointer;font-size:11.5px;color:var(--tw-text-secondary);text-align:left;min-width:0}',
      '.tw-role:hover{background:var(--tw-bg-hover)}',
      '.tw-check{flex:none;width:12px;height:12px;border-radius:3px;border:1px solid var(--tw-border-l3);display:flex;align-items:center;justify-content:center;font-size:9px;color:var(--tw-accent-contrast);background:var(--tw-bg-panel)}',
      '.tw-role[aria-checked="true"] .tw-check{background:var(--tw-accent);border-color:var(--tw-accent)}',
      '.tw-role .tw-role-name{flex:1 1 auto;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
      '.tw-role .tw-role-count{flex:none;font-size:10px;color:var(--tw-text-tertiary);font-variant-numeric:tabular-nums}',
      '.tw-legend{display:grid;grid-template-columns:1fr 1fr;gap:3px 8px;font-size:10.5px;color:var(--tw-text-secondary)}',
      '.tw-legend span{display:inline-flex;align-items:center;gap:4px;min-width:0}',
      '.tw-legend .tw-legend-note{grid-column:1 / -1;color:var(--tw-text-tertiary)}',
      '.tw-scrim{position:absolute;inset:0;background:rgba(15,17,21,.32);z-index:50}',
      '@keyframes tw-drawer-in{from{opacity:.55;transform:translateX(14px)}to{opacity:1;transform:translateX(0)}}',
      '.tw-drawer{position:absolute;top:0;bottom:0;z-index:60;background:var(--tw-bg-panel);display:flex;flex-direction:column;overflow:hidden;box-shadow:0 14px 36px rgba(15,17,21,.13),0 2px 8px rgba(15,17,21,.07);animation:tw-drawer-in 180ms cubic-bezier(.2,.7,.2,1) both}',
      '.tw-drawer-filters{left:0;width:min(302px,88vw);border-right:1px solid var(--tw-border-l1);animation-name:tw-drawer-in-left}',
      '@keyframes tw-drawer-in-left{from{opacity:.55;transform:translateX(-14px)}to{opacity:1;transform:translateX(0)}}',
      '.tw-drawer-filters .tw-filters{width:100%;border-right:0;flex:1;min-height:0}',
      '.tw-drawer-detail{right:0;width:min(404px,100%);border-left:1px solid var(--tw-border-l1)}',
      '.tw-drawer-head{flex:none;display:flex;align-items:center;justify-content:space-between;padding:6px 8px;border-bottom:1px solid var(--tw-border-l1);font-size:11px;color:var(--tw-text-secondary)}',
      '.tw-live-error{flex:none;display:flex;align-items:center;gap:8px;padding:4px 10px;background:var(--tw-error-soft);color:var(--tw-error);font-size:11px;border-bottom:1px solid var(--tw-border-l1)}',
      '.tw-live-error .tw-textbtn{color:var(--tw-error);text-decoration:underline;text-underline-offset:2px}',
      '.tw-toastwrap{position:absolute;left:50%;bottom:38px;transform:translateX(-50%);z-index:140;display:flex;flex-direction:column;gap:6px;max-width:min(90%,420px)}',
      '.tw-toast{background:var(--tw-tooltip-bg);color:var(--tw-tooltip-text);border-radius:8px;padding:8px 12px;font-size:11.5px;box-shadow:0 8px 24px rgba(15,17,21,.24);animation:tw-toast-in 160ms ease-out}',
      '@keyframes tw-toast-in{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:none}}',
      '.tw-headerbtn{flex:none;display:inline-flex;align-items:center;justify-content:center;width:24px;height:24px;padding:0;border:1px solid transparent;border-radius:6px;background:transparent;color:var(--tw-text-secondary);cursor:pointer}',
      '.tw-headerbtn:hover{background:var(--tw-bg-hover);color:var(--tw-text)}',
      '.tw-headerbtn svg{width:14px;height:14px}',
      '.tw-tabtitle{display:inline-flex;align-items:center;gap:4px;min-width:0;overflow:hidden}',
      '[data-size="wide"] .tw-filters{display:flex}',
      '[data-size="wide"] .tw-scrim{display:none;pointer-events:none}',
      '[data-size="mid"] .tw-filters{display:none}',
      '[data-size="mid"] .tw-detail{width:380px}',
      '[data-size="narrow"] .tw-filters,[data-size="tiny"] .tw-filters{display:none}',
      '[data-size="narrow"] .tw-detail,[data-size="tiny"] .tw-detail{display:none}',
      '[data-size="narrow"] .tw-brand-sub,[data-size="tiny"] .tw-brand-sub{display:none}',
      '[data-size="tiny"] .tw-gen,[data-size="tiny"] .tw-brand-sub{display:none}',
      '[data-size="tiny"] .tw-density{display:none}',
      '[data-size="mid"] .tw-density{display:none}',
      '[data-size="narrow"] .tw-density,[data-size="tiny"] .tw-density{display:none}',
      '[data-size="wide"] .tw-filter-launch{display:none}',
      '[data-size="mid"] .tw-filter-launch,[data-size="narrow"] .tw-filter-launch,[data-size="tiny"] .tw-filter-launch{display:inline-flex}',
      '[data-size="tiny"] .tw-search-kbd{display:none}',
      '@media (prefers-reduced-motion: reduce){.tw-root *,.tw-root *::before,.tw-root *::after{transition-duration:.01ms!important;animation-duration:.01ms!important}}',
      '@media (prefers-color-scheme: dark){.tw-root{',
      '--tw-bg-app:var(--dsw-alias-bg-base,rgb(18,19,22));',
      '--tw-bg-panel:var(--dsw-alias-bg-layer-1,rgb(26,27,31));',
      '--tw-bg-subtle:var(--dsw-alias-bg-layer-2,rgb(24,25,29));',
      '--tw-bg-inset:var(--dsw-alias-bg-layer-3,rgb(34,36,42));',
      '--tw-bg-elev:var(--dsw-alias-bg-layer-2,rgb(42,44,50));',
      '--tw-bg-hover:var(--dsw-alias-interactive-bg-hover,rgba(255,255,255,.055));',
      '--tw-bg-pressed:var(--dsw-alias-interactive-bg-active,rgba(255,255,255,.09));',
      '--tw-bg-selected:var(--dsw-alias-bg-multi-select,rgba(126,150,225,.15));',
      '--tw-border-l1:var(--dsw-alias-border-l1,rgba(255,255,255,.075));',
      '--tw-border-l2:var(--dsw-alias-border-l2,rgba(255,255,255,.14));',
      '--tw-border-l3:var(--dsw-alias-border-l3,rgba(255,255,255,.22));',
      '--tw-guide:var(--dsw-alias-border-l2,rgba(255,255,255,.17));',
      '--tw-text:var(--dsw-alias-label-primary,rgb(233,235,239));',
      '--tw-text-secondary:var(--dsw-alias-label-secondary,rgb(168,174,184));',
      '--tw-text-tertiary:var(--dsw-alias-label-tertiary,rgb(141,148,159));',
      '--tw-accent:var(--dsw-alias-link,rgb(157,177,239));',
      '--tw-accent-soft:rgba(126,150,225,.16);',
      '--tw-accent-line:rgba(157,177,239,.45);',
      '--tw-accent-contrast:rgb(20,22,26);',
      '--tw-success:var(--dsw-alias-state-success-primary,rgb(100,201,150));',
      '--tw-success-soft:rgba(100,201,150,.15);',
      '--tw-warn:var(--dsw-alias-state-warn-primary,rgb(223,171,84));',
      '--tw-warn-soft:rgba(223,171,84,.15);',
      '--tw-error:var(--dsw-alias-state-error-primary,rgb(231,145,137));',
      '--tw-error-soft:rgba(231,145,137,.15);',
      '--tw-idle:var(--dsw-alias-state-idle-primary,rgb(126,133,144));',
      '--tw-idle-soft:rgba(126,133,144,.2);',
      '--tw-mark:rgba(157,177,239,.3);',
      '--tw-tooltip-bg:rgb(45,48,54);',
      '}}',
    ].join('')

    function ensureStyles(doc) {
      var view = doc || (typeof document !== 'undefined' ? document : null)
      if (view === null || view === undefined) return
      if (view.getElementById(STYLE_ID) !== null) return
      var style = view.createElement('style')
      style.id = STYLE_ID
      style.textContent = CSS
      if (view.head !== null && view.head !== undefined) view.head.appendChild(style)
    }

    // ---------------------------------------------------------------------
    // Pure helpers shared by the UI and by tests (__test).
    // ---------------------------------------------------------------------
    function shortId(id) {
      var text = String(id || '')
      return text.length <= 12 ? text : text.slice(0, 8) + '…'
    }

    function formatTime(value) {
      if (typeof value !== 'string' || value.length === 0) return ''
      return value.replace('T', ' ').replace(/\.\d+Z?$/u, 'Z').replace(/Z$/u, ' UTC')
    }

    function evidenceOfNode(node) {
      if (node.resolvedBy === 'spawn-record') return 'recorded'
      if (node.resolvedBy === 'name-heuristic') return 'heuristic'
      if (node.resolvedBy === 'root') return 'root'
      return 'unattached'
    }

    function nodeIsMapped(node) {
      return node !== null && node !== undefined && typeof node.sessionId === 'string' && node.sessionId.length > 0
    }

    /** Live turn status for one node, derived from its sessions.list summary. */
    function liveStatusOf(node) {
      if (node === null || node === undefined) return null
      if (node.liveRunning === true) return { state: 'running', labelKey: 'status.running' }
      if (node.liveRunning === false) {
        return node.liveCompleted === true
          ? { state: 'done', labelKey: 'status.completed' }
          : { state: 'idle', labelKey: 'status.idle' }
      }
      return null
    }

    /**
     * Resolve a node's subagent address mode without depending on the
     * non-contractual list-snapshot subagent.address field (the real
     * sessions.list snapshot only carries id/displayTitle/running/parentId/
     * origin/projectionValues). Catalog entry.mode wins; row hints are read
     * defensively; anything missing becomes 'unknown'.
     */
    function sessionModeOf(item) {
      var mode = null
      if (item !== null && item !== undefined) {
        if (typeof item.mode === 'string' && item.mode.length > 0) mode = item.mode
        var row = item.row
        if (mode === null && row !== null && row !== undefined) {
          if (row.subagent !== null && row.subagent !== undefined && typeof row.subagent === 'object') {
            if (row.subagent.address !== null && row.subagent.address !== undefined && typeof row.subagent.address.mode === 'string') mode = row.subagent.address.mode
            else if (typeof row.subagent.mode === 'string') mode = row.subagent.mode
          }
          if (mode === null && typeof row.sessionMode === 'string' && row.sessionMode.length > 0) mode = row.sessionMode
        }
      }
      return mode === null || mode.length === 0 ? 'unknown' : mode
    }

    function modeTargetOf(node) {
      if (node === undefined || node === null) return undefined
      if (node.parentSessionId !== null && node.parentSessionId !== undefined
        && typeof node.sessionId === 'string' && node.sessionId.length > 0) {
        return {
          kind: 'subagent',
          address: {
            parentSessionId: node.parentSessionId,
            childSessionId: node.sessionId,
            mode: normalizeAddressMode(node.sessionMode),
          },
          sessionId: node.sessionId,
        }
      }
      if (typeof node.sessionId === 'string' && node.sessionId.length > 0) {
        return { kind: 'session', sessionId: node.sessionId }
      }
      return undefined
    }

    function normalizeAddressMode(mode) {
      return mode === 'one-shot' || mode === 'continuable' ? mode : 'unknown'
    }

    function sessionListOf(ctx) {
      try {
        if (ctx === undefined || ctx === null || ctx.sessions === undefined || ctx.sessions === null) return null
        var list = ctx.sessions.list
        if (list === undefined || list === null) return null
        var snapshot = typeof list.getSnapshot === 'function' ? list.getSnapshot() : list
        return snapshot !== null && typeof snapshot === 'object' ? snapshot : null
      } catch (error) {
        return null
      }
    }

    /**
     * Strict session-list probe used by the T71 error path: unlike
     * sessionListOf() it reports why the snapshot is unavailable so the panel can
     * keep the last good live tree and offer a real retry.
     */
    function probeSessionList(ctx) {
      try {
        if (ctx === undefined || ctx === null || ctx.sessions === undefined || ctx.sessions === null) {
          return { snapshot: null, error: { code: 'sessions-unavailable', message: 'ctx.sessions is unavailable' } }
        }
        var list = ctx.sessions.list
        if (list === undefined || list === null || typeof list.getSnapshot !== 'function') {
          return { snapshot: null, error: { code: 'sessions-unavailable', message: 'ctx.sessions.list is unavailable' } }
        }
        var snapshot = list.getSnapshot()
        if (snapshot === null || typeof snapshot !== 'object') {
          return { snapshot: null, error: { code: 'subscription-error', message: 'sessions snapshot is empty' } }
        }
        return { snapshot: snapshot, error: null }
      } catch (error) {
        return { snapshot: null, error: { code: 'subscription-error', message: errorText(error) } }
      }
    }

    function sessionRowOf(listSnapshot, sessionId) {
      if (listSnapshot === null || listSnapshot === undefined || typeof sessionId !== 'string') return null
      var byId = listSnapshot.byId
      if (byId === null || byId === undefined || byId[sessionId] === undefined) return null
      return byId[sessionId]
    }

    function catalogOf(listSnapshot, parentSessionId) {
      if (listSnapshot === null || listSnapshot === undefined || typeof parentSessionId !== 'string') return []
      var projections = listSnapshot.projectionsBySession
      if (projections === null || projections === undefined) return []
      var entry = projections[parentSessionId]
      if (entry === null || entry === undefined || entry.state !== 'ready' || entry.values === null || entry.values === undefined) return []
      var catalog = entry.values.subagentCatalog
      if (catalog === null || catalog === undefined) return []
      var list = Array.isArray(catalog) ? catalog : (catalog.values || (catalog.head && catalog.head.values) || [])
      return Array.isArray(list) ? list : []
    }

    // ---------------------------------------------------------------------
    // Model derivation: live sessions (ctx.sessions.list + subagentCatalog,
    // D02/D03).
    // ---------------------------------------------------------------------
    function emptyModel() {
      return {
        source: 'live',
        rootIds: [],
        nodesById: {},
        childrenById: {},
        nodes: [],
        stats: null,
        unattachedIds: [],
        liveEmpty: false,
        lastGood: true,
      }
    }

    /**
     * Walk SessionSummary.parentId up to the top-level/coordinator Session.
     * At most MAX_PARENT_DEPTH parent hops (swarm resolveSessionRoot parity):
     * a chain deeper than the cap resolves to its 32nd ancestor, and the
     * existing seen-set still short-circuits parentId cycles.
     */
    function liveRootIdOf(listSnapshot, currentSessionId) {
      var byId = listSnapshot === null || listSnapshot === undefined || listSnapshot.byId === null || listSnapshot.byId === undefined
        ? {}
        : listSnapshot.byId
      var id = currentSessionId
      var seen = {}
      var hops = 0
      while (typeof id === 'string' && id.length > 0 && seen[id] !== true && hops < MAX_PARENT_DEPTH) {
        seen[id] = true
        var row = byId[id]
        if (row === null || row === undefined || typeof row.parentId !== 'string' || row.parentId.length === 0) break
        if (byId[row.parentId] === undefined) break
        id = row.parentId
        hops += 1
      }
      return id
    }

    /**
     * Root -> current Session path (inclusive), using only rows present in the
     * list. Stops after MAX_PARENT_DEPTH parent hops, so a chain deeper than the
     * cap yields at most MAX_PARENT_DEPTH + 1 entries whose head is exactly the
     * ancestor liveRootIdOf() resolves; the seen-set still breaks cycles.
     */
    function liveSessionPathOf(listSnapshot, currentSessionId) {
      var byId = listSnapshot === null || listSnapshot === undefined || listSnapshot.byId === null || listSnapshot.byId === undefined
        ? {}
        : listSnapshot.byId
      var path = []
      var id = currentSessionId
      var seen = {}
      var hops = 0
      while (typeof id === 'string' && id.length > 0 && seen[id] !== true) {
        seen[id] = true
        var row = byId[id]
        if (row === undefined || row === null) break
        path.push(id)
        if (typeof row.parentId !== 'string' || row.parentId.length === 0) break
        if (byId[row.parentId] === undefined) break
        if (hops >= MAX_PARENT_DEPTH) break
        id = row.parentId
        hops += 1
      }
      path.reverse()
      if (path.length === 0 && typeof currentSessionId === 'string' && currentSessionId.length > 0) path.push(currentSessionId)
      return path
    }

    function childRoleOf(entryName) {
      var text = typeof entryName === 'string' ? entryName.toLowerCase() : ''
      if (/(?:verif|test|qa)/u.test(text)) return 'verifier'
      if (/(?:audit|review)/u.test(text)) return 'auditor'
      if (/(?:explor|research|scout)/u.test(text)) return 'explorer'
      if (/(?:plan|arch)/u.test(text)) return 'planner'
      return 'worker'
    }

    function buildLiveModel(listSnapshot, currentSessionId) {
      var model = emptyModel()
      model.source = 'live'
      model.currentSessionId = currentSessionId
      if (typeof currentSessionId !== 'string' || currentSessionId.length === 0) {
        model.liveEmpty = true
        return model
      }
      var byId = listSnapshot === null || listSnapshot === undefined || listSnapshot.byId === null || listSnapshot.byId === undefined
        ? {}
        : listSnapshot.byId
      var rootId = liveRootIdOf(listSnapshot, currentSessionId)
      model.liveRootId = rootId
      var rootRow = byId[rootId]
      var rootName = rootRow !== undefined && rootRow !== null
        ? (rootRow.displayTitle || rootRow.title || shortId(rootId))
        : shortId(rootId)
      var nodes = []
      var nodesById = {}
      var childrenById = {}
      var queue = [{ id: rootId, parent: null, depth: 0, row: rootRow, name: rootName, role: 'coordinator' }]
      var seen = {}
      while (queue.length > 0) {
        var item = queue.shift()
        if (seen[item.id] === true) continue
        seen[item.id] = true
        var row = item.row !== undefined && item.row !== null ? item.row : null
        var name = item.parent === null
          ? rootName
          : (typeof item.name === 'string' && item.name.length > 0
            ? item.name
            : (row !== null ? (row.displayTitle || row.title || shortId(item.id)) : shortId(item.id)))
        var projectionValues = row !== null && row.projectionValues !== null && row.projectionValues !== undefined && typeof row.projectionValues === 'object'
          ? row.projectionValues
          : null
        var timing = projectionValues !== null && projectionValues.subagentTiming !== null && projectionValues.subagentTiming !== undefined
          ? projectionValues.subagentTiming
          : (row !== null && row.subagentTiming !== null && row.subagentTiming !== undefined ? row.subagentTiming : null)
        var node = {
          id: item.id,
          name: name,
          parent: item.parent,
          depth: item.depth,
          role: item.parent === null ? 'coordinator' : (typeof item.role === 'string' && item.role.length > 0 ? item.role : 'worker'),
          gen: 0,
          milestone: null,
          resolvedBy: null,
          unattachedReason: null,
          verdict: null,
          updatedAt: null,
          sessionId: item.id,
          sessionMode: sessionModeOf(item),
          liveRunning: row !== null && typeof row.running === 'boolean' ? row.running : null,
          liveCompleted: timing !== null && timing.lastTurnCompleted === true,
          parentSessionId: item.parent,
          current: item.id === currentSessionId,
        }
        nodes.push(node)
        nodesById[node.id] = node
        if (childrenById[node.id] === undefined) childrenById[node.id] = []
        if (item.parent !== null && childrenById[item.parent] !== undefined) childrenById[item.parent].push(node.id)
        var catalog = catalogOf(listSnapshot, item.id)
        for (var catalogIndex = 0; catalogIndex < catalog.length; catalogIndex += 1) {
          var entry = catalog[catalogIndex]
          if (entry === null || entry === undefined) continue
          var entryId = entry.id || entry.childId
          if (typeof entryId !== 'string' || entryId.length === 0) continue
          if (seen[entryId] === true) continue
          var rowById = byId[entryId]
          var entryName = typeof entry.name === 'string' && entry.name.length > 0 ? entry.name : ''
          var entryLabel = typeof entry.label === 'string' && entry.label.length > 0 ? entry.label : ''
          var rowTitle = rowById !== undefined && rowById !== null
            ? (rowById.displayTitle || rowById.title || '')
            : ''
          var childName = entryName && entryLabel && entryLabel !== entryName
            ? entryName + ' · ' + entryLabel
            : (entryName || entryLabel || rowTitle || shortId(entryId))
          queue.push({
            id: entryId,
            parent: item.id,
            depth: item.depth + 1,
            row: rowById,
            mode: entry.mode,
            name: childName,
            role: childRoleOf(entryName),
          })
        }
      }
      // ZTG26-03 parent-chain guarantee: even while the root's subagentCatalog
      // projection is still loading, materialize the root -> current path so the
      // pane never shows an empty tree for a child Session.
      var path = liveSessionPathOf(listSnapshot, currentSessionId)
      var previous = null
      for (var pathIndex = 0; pathIndex < path.length; pathIndex += 1) {
        var pathId = path[pathIndex]
        if (nodesById[pathId] === undefined) {
          var pathRow = byId[pathId]
          var pathNode = {
            id: pathId,
            name: pathRow !== undefined && pathRow !== null ? (pathRow.displayTitle || pathRow.title || shortId(pathId)) : shortId(pathId),
            parent: previous,
            depth: pathIndex,
            role: pathIndex === 0 ? 'coordinator' : 'worker',
            gen: 0,
            milestone: null,
            resolvedBy: null,
            unattachedReason: null,
            verdict: null,
            updatedAt: null,
            sessionId: pathId,
            sessionMode: sessionModeOf({ row: pathRow }),
            liveRunning: pathRow !== undefined && pathRow !== null && typeof pathRow.running === 'boolean' ? pathRow.running : null,
            liveCompleted: false,
            parentSessionId: previous,
            current: pathId === currentSessionId,
          }
          nodes.push(pathNode)
          nodesById[pathId] = pathNode
          if (childrenById[pathId] === undefined) childrenById[pathId] = []
          if (previous !== null && childrenById[previous] !== undefined) childrenById[previous].push(pathId)
        }
        previous = pathId
      }
      if (nodes.length <= 1 && rootId === currentSessionId) {
        model.liveEmpty = true
        model.nodes = nodes
        model.nodesById = nodesById
        model.childrenById = childrenById
        model.rootIds = [rootId]
        return model
      }
      model.nodes = nodes
      model.nodesById = nodesById
      model.childrenById = childrenById
      model.rootIds = [rootId]
      model.stats = liveStats(nodes)
      return model
    }

    function liveStats(nodes) {
      var perRole = {}
      var mapped = 0
      for (var index = 0; index < nodes.length; index += 1) {
        var node = nodes[index]
        perRole[node.role] = (perRole[node.role] || 0) + 1
        if (typeof node.sessionId === 'string') mapped += 1
      }
      return {
        nodeCount: nodes.length,
        roles: Object.keys(perRole),
        perRole: perRole,
        mapping: { mapped: mapped, unmapped: nodes.length - mapped },
      }
    }

    // ---------------------------------------------------------------------
    // Filtering / row derivation (T31/T32/T36-T40/T44/T53/T54/T95).
    // ---------------------------------------------------------------------
    function emptyFilters() {
      return { mapping: 'all', roles: [] }
    }

    function filtersActive(state) {
      var filters = state.filters || emptyFilters()
      return String(state.search || '').trim().length > 0
        || (filters.mapping !== undefined && filters.mapping !== 'all')
        || (Array.isArray(filters.roles) && filters.roles.length > 0)
    }

    function nodeMatchesSearch(node, query) {
      if (query.length === 0) return true
      var haystack = [node.id, node.name, node.role, node.milestone, node.updatedAt]
        .filter(function (value) { return typeof value === 'string' })
        .join('\n')
        .toLowerCase()
      return haystack.indexOf(query) >= 0
    }

    function nodeMatchesFilters(node, state) {
      var filters = state.filters || emptyFilters()
      if (filters.mapping !== undefined && filters.mapping !== 'all') {
        var mapped = nodeIsMapped(node)
        if (filters.mapping === 'mapped' && !mapped) return false
        if (filters.mapping === 'unmapped' && mapped) return false
      }
      if (Array.isArray(filters.roles) && filters.roles.length > 0 && filters.roles.indexOf(node.role) < 0) return false
      return nodeMatchesSearch(node, String(state.search || '').trim().toLowerCase())
    }

    function deriveRows(model, state) {
      var active = filtersActive(state)
      var collapsed = {}
      var collapsedList = Array.isArray(state.collapsed) ? state.collapsed : []
      for (var collapsedIndex = 0; collapsedIndex < collapsedList.length; collapsedIndex += 1) collapsed[collapsedList[collapsedIndex]] = true
      var matches = {}
      var matchingDescendant = {}
      var nodes = model.nodes
      var matchedCount = 0
      var childrenById = model.childrenById
      for (var nodeIndex = 0; nodeIndex < nodes.length; nodeIndex += 1) {
        var node = nodes[nodeIndex]
        var matched = nodeMatchesFilters(node, state)
        matches[node.id] = matched
        if (matched) matchedCount += 1
        if (matched && node.parent !== null) {
          var ancestor = node.parent
          var guard = 0
          while (ancestor !== null && ancestor !== undefined && guard < 64) {
            matchingDescendant[ancestor] = true
            var ancestorNode = model.nodesById[ancestor]
            ancestor = ancestorNode === undefined ? null : ancestorNode.parent
            guard += 1
          }
        }
      }
      var rows = []
      var visibleIds = {}
      var stack = []
      var roots = model.rootIds.slice()
      for (var rootIndex = roots.length - 1; rootIndex >= 0; rootIndex -= 1) stack.push({ id: roots[rootIndex], depth: 0, context: false })
      var unattachedTotal = Array.isArray(model.unattachedIds) ? model.unattachedIds.length : 0
      if (unattachedTotal > 0) {
        stack.push({ group: 'unattached', depth: 0 })
      }
      var expandedCount = 0
      while (stack.length > 0) {
        var item = stack.pop()
        if (item.group === 'unattached') {
          var groupMatches = active ? model.unattachedIds.some(function (id) { return matches[id] === true }) : true
          if (!groupMatches) continue
          rows.push({
            kind: 'group',
            id: '__unattached__',
            label: 'unattached.group',
            depth: 0,
            counts: countUnattached(model),
          })
          for (var unattachedIndex = model.unattachedIds.length - 1; unattachedIndex >= 0; unattachedIndex -= 1) {
            stack.push({ id: model.unattachedIds[unattachedIndex], depth: 0, unattached: true })
          }
          continue
        }
        var rowNode = model.nodesById[item.id]
        if (rowNode === undefined) continue
        if (visibleIds[item.id] === true) continue
        var kids = childrenById[item.id] || []
        var isMatch = matches[item.id] === true
        var include = active ? (isMatch || matchingDescendant[item.id] === true) : true
        if (!include) continue
        if (item.unattached === true && active && !isMatch && matchingDescendant[item.id] !== true) continue
        visibleIds[item.id] = true
        var hasChildren = kids.length > 0
        var expanded = !collapsed[item.id]
        var descend = hasChildren && (active ? (isMatch || matchingDescendant[item.id] === true) : expanded)
        var isContext = active && !isMatch
        var row = {
          kind: 'node',
          id: item.id,
          node: rowNode,
          depth: item.depth,
          context: isContext,
          matched: isMatch,
          hasChildren: hasChildren,
          expanded: hasChildren && expanded,
          evidence: isContext ? 'context' : evidenceOfNode(rowNode),
        }
        rows.push(row)
        if (hasChildren && descend) {
          if (expanded) expandedCount += 1
          for (var kidIndex = kids.length - 1; kidIndex >= 0; kidIndex -= 1) {
            var kid = model.nodesById[kids[kidIndex]]
            if (kid === undefined) continue
            var kidMatch = matches[kid.id] === true
            var kidContext = active && !kidMatch
            if (active && !kidMatch && matchingDescendant[kid.id] !== true) continue
            stack.push({ id: kid.id, depth: item.depth + 1, context: kidContext })
          }
        }
      }
      var mappingCounts = countMapping(model)
      return {
        rows: rows,
        matchedCount: matchedCount,
        visibleCount: rows.filter(function (row) { return row.kind === 'node' }).length,
        active: active,
        expandedCount: expandedCount,
        mappingCounts: mappingCounts,
      }
    }

    function countUnattached(model) {
      var counts = { noParentRecord: 0, parentUnresolvable: 0, cycle: 0, total: model.unattachedIds.length }
      for (var index = 0; index < model.unattachedIds.length; index += 1) {
        var node = model.nodesById[model.unattachedIds[index]]
        if (node === undefined) continue
        if (node.unattachedReason === 'no-parent-record') counts.noParentRecord += 1
        else if (node.unattachedReason === 'parent-unresolvable') counts.parentUnresolvable += 1
        else counts.cycle += 1
      }
      return counts
    }

    function countMapping(model) {
      var mapped = 0
      var total = 0
      for (var index = 0; index < model.nodes.length; index += 1) {
        var node = model.nodes[index]
        if (node.parent === null && node.resolvedBy === 'unattached') continue
        total += 1
        if (nodeIsMapped(node)) mapped += 1
      }
      return { mapped: mapped, unmapped: total - mapped, total: total }
    }

    function ancestorsOf(model, nodeId) {
      var chain = []
      var node = model === null || model === undefined ? undefined : model.nodesById[nodeId]
      var guard = 0
      while (node !== undefined && node.parent !== null && guard < 64) {
        node = model.nodesById[node.parent]
        if (node === undefined) break
        chain.unshift(node)
        guard += 1
      }
      return chain
    }


    // ---------------------------------------------------------------------
    // Preferences (T13 collapsed set / T30 density; D14 persist key).
    // The host seed store is used when available; localStorage is the
    // guaranteed fallback and the observable contract of T13.
    // ---------------------------------------------------------------------
    function defaultPrefs() {
      return { collapsed: [], density: DEFAULT_DENSITY }
    }

    function sanitizePrefs(value, fallback) {
      var base = fallback || defaultPrefs()
      var prefs = { collapsed: [], density: base.density }
      if (value === null || typeof value !== 'object') return prefs
      if (Array.isArray(value.collapsed)) {
        prefs.collapsed = value.collapsed.filter(function (item) { return typeof item === 'string' })
      }
      if (DENSITIES.indexOf(value.density) >= 0) prefs.density = value.density
      return prefs
    }

    function prefStorage() {
      try {
        if (typeof window !== 'undefined' && window !== null && window.localStorage !== undefined) return window.localStorage
      } catch (error) {
        // Access to localStorage can throw in hardened webviews.
      }
      try {
        if (typeof globalThis !== 'undefined' && globalThis !== null && globalThis.localStorage !== undefined) return globalThis.localStorage
      } catch (error) {
        // no storage available
      }
      return null
    }

    function readLocalPrefs(fallback) {
      try {
        var storage = prefStorage()
        if (storage === null) return fallback
        var raw = storage.getItem(LS_KEY)
        if (raw === null || raw.length === 0) return fallback
        return sanitizePrefs(JSON.parse(raw), fallback)
      } catch (error) {
        return fallback
      }
    }

    function persistLocalPrefs(prefs) {
      try {
        var storage = prefStorage()
        if (storage === null) return
        storage.setItem(LS_KEY, JSON.stringify({
          collapsed: prefs.collapsed,
          density: prefs.density,
        }))
      } catch (error) {
        // Quota/private-mode failures are not user-visible: the UI keeps working.
      }
    }

    function createPrefStore() {
      var initial = defaultPrefs()
      var current = readLocalPrefs(initial)
      var listeners = []
      if (storeLib !== null && typeof storeLib.createSnapshotStore === 'function') {
        try {
          var handle = storeLib.createSnapshotStore(current, { persist: { name: LS_KEY } })
          if (handle !== null && typeof handle === 'object' && typeof handle.getSnapshot === 'function') {
            var snapshot = handle.getSnapshot()
            if (snapshot !== null && typeof snapshot === 'object') current = sanitizePrefs(snapshot, current)
          }
        } catch (error) {
          // Seed-store shape drift must not break the panel: localStorage remains.
        }
      }
      return {
        get: function () { return current },
        subscribe: function (listener) {
          listeners.push(listener)
          return function () {
            var index = listeners.indexOf(listener)
            if (index >= 0) listeners.splice(index, 1)
          }
        },
        set: function (next) {
          current = sanitizePrefs(next, current)
          persistLocalPrefs(current)
          for (var index = 0; index < listeners.length; index += 1) listeners[index]()
        },
      }
    }

    // ---------------------------------------------------------------------
    // Red line ③: the only session-opening path in this plugin.
    // String ids are pre-checked against sessions.list; unknown ids first await
    // one ctx.sessions.refresh() and re-check (D8), then fail with a clear
    // message and zero openSession calls. Everything is try/catch protected.
    // ---------------------------------------------------------------------
    async function refreshSessionsOnce(ctx) {
      try {
        if (ctx !== undefined && ctx !== null && ctx.sessions !== undefined && typeof ctx.sessions.refresh === 'function') {
          await ctx.sessions.refresh()
          return true
        }
      } catch (error) {
        return false
      }
      return false
    }

    async function refreshProjectionOnce(ctx, parentSessionId) {
      try {
        if (ctx !== undefined && ctx !== null && ctx.sessions !== undefined && typeof ctx.sessions.refreshProjections === 'function') {
          await ctx.sessions.refreshProjections(parentSessionId)
          return true
        }
      } catch (error) {
        return false
      }
      return false
    }

    function catalogHasChild(listSnapshot, parentSessionId, childSessionId) {
      var catalog = catalogOf(listSnapshot, parentSessionId)
      for (var index = 0; index < catalog.length; index += 1) {
        var entry = catalog[index]
        if (entry !== null && entry !== undefined && (entry.id === childSessionId || entry.childId === childSessionId)) return true
      }
      return false
    }

    async function prevalidateJump(ctx, target) {
      var refreshed = false
      var listSnapshot = sessionListOf(ctx)
      if (target.kind === 'session') {
        if (sessionRowOf(listSnapshot, target.sessionId) !== null) return { ok: true, refreshed: false }
        refreshed = await refreshSessionsOnce(ctx)
        listSnapshot = sessionListOf(ctx)
        if (sessionRowOf(listSnapshot, target.sessionId) !== null) return { ok: true, refreshed: refreshed }
        return { ok: false, code: 'unknown-session', refreshed: refreshed }
      }
      var address = target.address
      if (catalogHasChild(listSnapshot, address.parentSessionId, address.childSessionId)) return { ok: true, refreshed: false }
      refreshed = await refreshSessionsOnce(ctx)
      listSnapshot = sessionListOf(ctx)
      if (catalogHasChild(listSnapshot, address.parentSessionId, address.childSessionId)) return { ok: true, refreshed: refreshed }
      await refreshProjectionOnce(ctx, address.parentSessionId)
      listSnapshot = sessionListOf(ctx)
      if (catalogHasChild(listSnapshot, address.parentSessionId, address.childSessionId)) return { ok: true, refreshed: true }
      var childRow = sessionRowOf(listSnapshot, address.childSessionId)
      if (childRow !== null && (childRow.parentId === undefined || childRow.parentId === null || childRow.parentId === address.parentSessionId)) {
        return { ok: true, refreshed: true }
      }
      return { ok: false, code: 'unknown-session', refreshed: true }
    }

    /**
     * Open one DSH session/subagent with pre-validation and try/catch.
     * @param {object} ctx host client context
     * @param {{kind:'session',sessionId:string}|{kind:'subagent',address:object,sessionId:string}} target
     * @param {{t:Function, notify?:boolean}} [options]
     * @returns {Promise<{ok:boolean,code?:string,message?:string,refreshed?:boolean}>}
     */
    async function openSessionSafe(ctx, target, options) {
      var opts = options || {}
      var t = typeof opts.t === 'function' ? opts.t : function (key) { return translate('zh', key) }
      if (target === undefined || target === null) {
        return { ok: false, code: 'bad-target', message: 'no resolved target' }
      }
      if (typeof ctx === 'undefined' || ctx === null || ctx.uiWorkspace === undefined
        || typeof ctx.uiWorkspace.openSession !== 'function') {
        return { ok: false, code: 'host-unavailable', message: 'uiWorkspace.openSession is unavailable' }
      }
      var validation
      try {
        validation = await prevalidateJump(ctx, target)
      } catch (error) {
        validation = { ok: false, code: 'prevalidation-failed', message: errorText(error) }
      }
      if (validation.ok !== true) {
        var targetId = target.kind === 'session' ? target.sessionId : target.address.childSessionId
        var message = t('toast.unknownSession') + shortId(targetId) + t('toast.unknownSession.tail')
        if (opts.notify !== false) notifyHost(ctx, message)
        return { ok: false, code: validation.code === undefined ? 'unknown-session' : validation.code, message: message, refreshed: validation.refreshed === true }
      }
      var jumpTarget = target.kind === 'session' ? target.sessionId : target.address
      try {
        ctx.uiWorkspace.openSession(jumpTarget)
        return { ok: true, refreshed: validation.refreshed === true }
      } catch (error) {
        var failure = t('toast.unknownSession') + errorText(error)
        if (opts.notify !== false) notifyHost(ctx, failure)
        return { ok: false, code: 'host-failed', message: failure }
      }
    }

    /** Host notification (D12 contextMenus/notify family); best effort. */
    function notifyHost(ctx, message) {
      try {
        if (ctx !== undefined && ctx !== null && typeof ctx.notify === 'function') {
          ctx.notify(String(message), false)
        }
      } catch (error) {
        // Notifications must never throw through the click path.
      }
    }

    function errorText(error) {
      if (error === null || error === undefined) return 'unknown error'
      if (typeof error === 'string') return error
      if (error instanceof Error) return error.message
      if (typeof error.message === 'string') return error.message
      return String(error)
    }

    // ---------------------------------------------------------------------
    // Native pane-tab entry (phase 2.6): the host slash command is gone. The
    // right-sidebar guide card and the client ActionSpec /teamwork-tree open
    // the same native pane-tab; no HTTP link and no chat message are produced
    // (R5 ruling Q3=b). The session-header button was removed in B-rework.
    // ---------------------------------------------------------------------
    /** Reveal the same native pane-tab for a jumped Session (no HTTP/link). */
    function revealTeamworkPane(ctx, sessionId) {
      try {
        if (ctx === null || ctx === undefined || ctx.sidebarRight === undefined || ctx.sidebarRight === null
          || typeof ctx.sidebarRight.openTab !== 'function') return undefined
        return ctx.sidebarRight.openTab(TAB_KIND, { params: { sessionId: sessionId }, revealIfOpened: true })
      } catch (error) {
        return undefined
      }
    }

    async function openTeamworkPane(ctx, sessionId) {
      try {
        var params = typeof sessionId === 'string' && sessionId.length > 0 ? { sessionId: sessionId } : {}
        if (ctx !== undefined && ctx !== null && ctx.sidebarRight !== undefined
          && typeof ctx.sidebarRight.openTab === 'function') {
          return ctx.sidebarRight.openTab(TAB_KIND, { params: params, revealIfOpened: true })
        }
        return undefined
      } catch (error) {
        return undefined
      }
    }

    // ---------------------------------------------------------------------
    // Small view helpers.
    // ---------------------------------------------------------------------
    function icon(name, h) {
      var paths = {
        search: 'M10.5 3a7.5 7.5 0 1 0 4.6 13.4l4.2 4.2 1.4-1.4-4.2-4.2A7.5 7.5 0 0 0 10.5 3Zm0 2a5.5 5.5 0 1 1 0 11 5.5 5.5 0 0 1 0-11Z',
        chevron: 'M6 3.5 12.5 10 6 16.5l-1.4-1.4L9.7 10 4.6 4.9 6 3.5Z',
        expand: 'M4 9V4h5M20 15v5h-5M4 15v5h5M20 9V4h-5',
        collapse: 'M9 4v5H4M15 20v-5h5M9 20v-5H4M15 4v5h5',
        filter: 'M3 5h18l-7 8v6l-4-2v-4L3 5Z',
        close: 'M6 6l12 12M18 6L6 18',
        copy: 'M8 8h11v12H8zM5 4h11v3',
        external: 'M14 4h6v6M20 4l-9 9M9 5H5v14h14v-4',
        leaf: 'M12 21c0-6 4-10 9-11-1 7-5 11-9 11Zm0 0C9 15 6 12 3 11c1 6 4 10 9 10Z',
        warn: 'M12 3 2 21h20L12 3Zm0 6v6m0 3v.1',
        tree: 'M12 3v5M12 8H6v4M12 8h6v4M6 16v-4M18 16v-4',
      }
      var d = paths[name]
      if (d === undefined) return null
      return h('svg', { viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.6, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': 'true' },
        h('path', { d: d }))
    }

    var ROLE_MEANINGS = {
      zh: {
        orchestrator: '总协调者', sub_orchestrator: '子协调者', auditor: '审计员', challenger: '挑战者',
        explorer: '探索者', reviewer: '评审员', worker: '执行者', spec_miner: '规格挖掘者',
        interviewer: '访谈者', sentinel: '哨兵', victory_auditor: '胜利审计员', judge_variance_gate: '方差裁判（门）',
        judge_variance_victory_auditor: '方差裁判（胜利审计）', round2_gate_r3: '第二轮门（r3）',
        teamwork_auditor: '团队审计员', teamwork_challenger: '团队挑战者', teamwork_explorer: '团队探索者',
        teamwork_reviewer: '团队评审员', teamwork_spec: '团队规格员', teamwork_worker: '团队执行者',
        coordinator: '协调者', verifier: '验证者', planner: '规划者', subagent: '子代理', unknown: '未知角色',
      },
      en: {
        orchestrator: 'orchestrator', sub_orchestrator: 'sub-orchestrator', auditor: 'auditor', challenger: 'challenger',
        explorer: 'explorer', reviewer: 'reviewer', worker: 'worker', spec_miner: 'spec miner',
        interviewer: 'interviewer', sentinel: 'sentinel', victory_auditor: 'victory auditor', judge_variance_gate: 'variance judge (gate)',
        judge_variance_victory_auditor: 'variance judge (victory audit)', round2_gate_r3: 'round-2 gate (r3)',
        teamwork_auditor: 'teamwork auditor', teamwork_challenger: 'teamwork challenger', teamwork_explorer: 'teamwork explorer',
        teamwork_reviewer: 'teamwork reviewer', teamwork_spec: 'teamwork spec', teamwork_worker: 'teamwork worker',
        coordinator: 'coordinator', verifier: 'verifier', planner: 'planner', subagent: 'subagent', unknown: 'unknown role',
      },
    }

    function roleTitle(lang, role) {
      var table = ROLE_MEANINGS[lang === 'en' ? 'en' : 'zh']
      var label = table[role]
      if (label === undefined) label = ROLE_MEANINGS.zh[role]
      if (label === undefined) return role
      return label + ' · ' + role
    }

    function verdictLabel(t, verdict) {
      if (verdict === 'clean') return t('verdict.clean')
      if (verdict === 'violation') return t('verdict.violation')
      if (verdict === 'pending') return t('verdict.pending')
      if (verdict === 'unknown') return t('verdict.unknown')
      return t('verdict.none')
    }

    function ariaLabelForRow(node, t, isCurrent, evidence, live) {
      var parts = [node.name]
      if (live !== null && live !== undefined) parts.push(t(live.labelKey))
      else parts.push(t('status.unknown'))
      if (evidence === 'heuristic') parts.push('heuristic parent')
      if (nodeIsMapped(node)) parts.push(t('filters.mapped'), node.sessionId === undefined ? '' : node.sessionId)
      else parts.push(t('filters.unmapped'), t('detail.openSession.unmappedTip'))
      if (isCurrent === true) parts.push(t('detail.current'))
      return parts.filter(function (part) { return typeof part === 'string' && part.length > 0 }).join(', ')
    }

    function highlight(text, query, h, keyPrefix) {
      if (query === null || query === undefined || String(query).length === 0) return text
      var source = String(text)
      var lower = source.toLowerCase()
      var needle = String(query).toLowerCase()
      var index = lower.indexOf(needle)
      if (index < 0) return source
      var parts = []
      var cursor = 0
      var seq = 0
      while (index >= 0) {
        if (index > cursor) parts.push(source.slice(cursor, index))
        parts.push(h('mark', { key: (keyPrefix || 'm') + seq, className: 'tw-mark' }, source.slice(index, index + needle.length)))
        seq += 1
        cursor = index + needle.length
        index = lower.indexOf(needle, cursor)
      }
      if (cursor < source.length) parts.push(source.slice(cursor))
      return parts
    }


    // ---------------------------------------------------------------------
    // Pane body: the whole tree UI. One function component keeps the hook
    // surface small and predictable (React 18 / rc.3 hook rules).
    // ---------------------------------------------------------------------
    function tabOf(props) {
      try {
        if (props !== null && props !== undefined && typeof props.useTabInfo === 'function') {
          var info = props.useTabInfo()
          if (info !== null && info !== undefined && info.tab !== null && info.tab !== undefined) return info.tab
        }
      } catch (error) {
        return null
      }
      return null
    }

    function tabParamsOf(props) {
      var tab = tabOf(props)
      var params = tab !== null && tab !== undefined && tab.params !== null && tab.params !== undefined ? tab.params : null
      return params !== null && typeof params === 'object' ? params : {}
    }

    function tabVisibleOf(props) {
      try {
        if (props === null || props === undefined || typeof props.useTabInfo !== 'function') return true
        var info = props.useTabInfo()
        return info === null || info === undefined || info.visible !== false
      } catch (error) {
        return true
      }
    }

    function sessionIdOf(props) {
      if (props !== null && props !== undefined && typeof props.sessionId === 'string' && props.sessionId.length > 0) return props.sessionId
      var params = tabParamsOf(props)
      if (typeof params.sessionId === 'string' && params.sessionId.length > 0) return params.sessionId
      var tab = tabOf(props)
      if (tab !== null && tab !== undefined && typeof tab.sessionId === 'string') return tab.sessionId
      return ''
    }

    function basenameOf(value) {
      if (typeof value !== 'string' || value.length === 0) return ''
      var parts = value.replace(/\\/gu, '/').split('/')
      return parts[parts.length - 1] || value
    }

    function makeBody(ctx) {
      var prefStore = createPrefStore()
      var projectionRequests = {}
      var toastSeq = 0

      function TeamworkPaneBody(props) {
        var h = React.createElement
        var t = makeT(props)
        try { ensureStyles(typeof document !== 'undefined' ? document : null) } catch (error) { /* document-less test */ }
        var sessionId = sessionIdOf(props)
        var tabVisible = tabVisibleOf(props)
        var containerRef = React.useRef(null)
        var searchRef = React.useRef(null)
        var mountedRef = React.useRef(true)
        var detailDrawerRef = React.useRef(null)
        var filtersDrawerRef = React.useRef(null)
        var lastFocusRef = React.useRef(null)
        var lastFocusDescriptorRef = React.useRef(null)
        var drawerWasOpenRef = React.useRef(false)
        var lastGoodLiveRef = React.useRef(null)
        var projectionSessionRef = React.useRef(sessionId)
        var projectionVisibleRef = React.useRef(tabVisible)
        var [projectionEpoch, setProjectionEpoch] = React.useState(0)

        var [state, setState] = React.useState(function () {
          var prefs = prefStore.get()
          return {
            collapsed: prefs.collapsed.slice(),
            density: prefs.density,
            selectedId: null,
            focusedId: null,
            search: '',
            filters: emptyFilters(),
            drawerOpen: false,
            filtersOpen: false,
            toasts: [],
            scrollTarget: null,
            liveError: null,
            liveRetry: 0,
          }
        })
        var [width, setWidth] = React.useState(0)
        var [sessionsSnapshot, setSessionsSnapshot] = React.useState(function () { return sessionListOf(ctx) })

        // Roving container-width breakpoints (spec §4.2: pane width, not window).
        // A stable callback ref re-measures when the host shell remounts the
        // body (keepMounted tabs keep the same node in production); the
        // ResizeObserver keeps breakpoints right while the pane is docked.
        var observerRef = React.useRef(null)
        var measureContainer = React.useCallback(function (element) {
          containerRef.current = element
          if (element === null || element === undefined) return
          var apply = function () { setWidth(element.clientWidth || 0) }
          apply()
          if (typeof ResizeObserver !== 'function') return
          if (observerRef.current !== null && observerRef.current !== undefined) observerRef.current.disconnect()
          var observer = new ResizeObserver(apply)
          observer.observe(element)
          observerRef.current = observer
        }, [])

        // Live data subscription: ctx.sessions.list via useSyncExternalStore
        // (T71/T72). Re-subscribes only if the service identity changes.
        var subscribeSessions = React.useCallback(function (listener) {
          try {
            if (ctx === null || ctx === undefined || ctx.sessions === null || ctx.sessions === undefined) return function () {}
            var list = ctx.sessions.list
            if (list === null || list === undefined || typeof list.subscribe !== 'function') return function () {}
            return list.subscribe(listener)
          } catch (error) {
            return function () {}
          }
        }, [])
        var snapshotSessions = React.useCallback(function () { return sessionListOf(ctx) }, [])
        var liveSnapshot
        try {
          liveSnapshot = React.useSyncExternalStore(subscribeSessions, snapshotSessions)
        } catch (error) {
          liveSnapshot = sessionsSnapshot
        }

        // Keep a plain state mirror for handlers that run outside render.
        React.useEffect(function () {
          setSessionsSnapshot(liveSnapshot)
        }, [liveSnapshot])

        React.useEffect(function () {
          mountedRef.current = true
          return function () { mountedRef.current = false }
        }, [])

        // Reactive live catalog: refresh projections of the current session once
        // per session/visibility transition. ZTG26-03: a retained
        // (keepMounted) pane survives Session changes, so request flags from the
        // previous Session must be dropped and the scoped projections re-fetched
        // when this body becomes the foreground Session again. No timer, no poll:
        // each refresh is single-flight per Session and retried only on the next
        // real transition; success forces one local re-render in case the host
        // notification lands before our promise resolves.
        React.useEffect(function () {
          var sessionChanged = projectionSessionRef.current !== sessionId
          var becameVisible = tabVisible === true && projectionVisibleRef.current !== true
          projectionSessionRef.current = sessionId
          projectionVisibleRef.current = tabVisible
          if (sessionId.length === 0 || tabVisible !== true) return
          if (sessionChanged || becameVisible) projectionRequests = {}
          var sessions = ctx !== null && ctx !== undefined ? ctx.sessions : null
          var refreshProjections = sessions !== null && sessions !== undefined ? sessions.refreshProjections : null
          var list = sessionListOf(ctx)
          var settled = 0
          function bumpOnce() {
            if (settled !== 0) return
            settled = 1
            if (mountedRef.current === true) setProjectionEpoch(function (value) { return value + 1 })
          }
          var ids = [sessionId]
          if (list !== null && list !== undefined) {
            var liveRootId = liveRootIdOf(list, sessionId)
            if (ids.indexOf(liveRootId) < 0) ids.push(liveRootId)
            var livePath = liveSessionPathOf(list, sessionId)
            for (var pathIndex = 0; pathIndex < livePath.length; pathIndex += 1) {
              if (ids.indexOf(livePath[pathIndex]) < 0) ids.push(livePath[pathIndex])
            }
          }
          var projections = list !== null && list !== undefined ? list.projectionsBySession : null
          if (projections !== null && projections !== undefined) {
            var keys = Object.keys(projections)
            for (var index = 0; index < keys.length; index += 1) ids.push(keys[index])
          }
          for (var idIndex = 0; idIndex < ids.length; idIndex += 1) {
            var id = ids[idIndex]
            if (projectionRequests[id] !== undefined) continue
            if (typeof refreshProjections !== 'function') continue
            projectionRequests[id] = 'pending'
            try {
              ;(function (requestId) {
                var pending = refreshProjections.call(sessions, requestId)
                if (pending !== null && pending !== undefined && typeof pending.then === 'function') {
                  pending.then(function () {
                    projectionRequests[requestId] = 'done'
                    bumpOnce()
                  }).catch(function () {
                    // Keep the failure recorded for this transition only; a later
                    // Session/visibility change resets the map and retries.
                    projectionRequests[requestId] = 'failed'
                  })
                } else {
                  projectionRequests[requestId] = 'done'
                }
              })(id)
            } catch (error) {
              projectionRequests[id] = 'failed'
            }
          }
          if ((sessionChanged || becameVisible) && sessions !== null && sessions !== undefined && typeof sessions.refresh === 'function') {
            try {
              var pendingList = sessions.refresh()
              if (pendingList !== null && pendingList !== undefined && typeof pendingList.then === 'function') {
                pendingList.then(bumpOnce).catch(function () {})
              }
            } catch (error) {
              // A baseline refresh miss is surfaced by the normal empty/error state.
            }
          }
        }, [sessionId, liveSnapshot, tabVisible, projectionEpoch])

        // Toast auto-dismiss (client-local, not a background service).
        React.useEffect(function () {
          if (state.toasts.length === 0) return undefined
          var timer = setTimeout(function () {
            if (mountedRef.current !== true) return
            setState(function (previous) { return Object.assign({}, previous, { toasts: [] }) })
          }, 2800)
          return function () { clearTimeout(timer) }
        }, [state.toasts])

        // Model + rows for this render (live-only).
        var liveProbe = probeSessionList(ctx)
        var liveSnapshotForModel = liveSnapshot !== null && liveSnapshot !== undefined ? liveSnapshot : liveProbe.snapshot
        var liveModel = buildLiveModel(liveSnapshotForModel, sessionId)
        if (liveModel.liveEmpty !== true) lastGoodLiveRef.current = liveModel
        if (liveProbe.error !== null && liveModel.liveEmpty === true && lastGoodLiveRef.current !== null) {
          liveModel = lastGoodLiveRef.current
        }
        var model = liveModel
        var derived = deriveRows(model, state)
        var rows = derived.rows
        var selected = state.selectedId !== null ? model.nodesById[state.selectedId] : undefined
        var liveBroken = liveProbe.error !== null
        var activeFilters = filtersActive(state)
        var containerSize = width >= MID_BREAK ? 'wide' : (width >= NARROW_BREAK ? 'mid' : (width >= TINY_BREAK ? 'narrow' : 'tiny'))
        var showDetailColumn = containerSize === 'wide' || containerSize === 'mid'
        var detailDrawerOpen = state.drawerOpen === true && showDetailColumn !== true && selected !== undefined && selected !== null
        var filtersDrawerOpen = state.filtersOpen === true && containerSize !== 'wide'

        function update(patch) {
          setState(function (previous) { return Object.assign({}, previous, patch) })
        }

        function pushToast(text) {
          var id = 'tw-toast-' + (toastSeq += 1)
          setState(function (previous) {
            var next = previous.toasts.concat([{ id: id, text: String(text) }])
            return Object.assign({}, previous, { toasts: next.slice(-3) })
          })
        }

        function persistPrefs(patch) {
          var current = prefStore.get()
          prefStore.set(Object.assign({}, current, patch))
        }

        function isNarrowView() {
          return containerSize === 'narrow' || containerSize === 'tiny'
        }

        // ---- navigation / selection --------------------------------------
        function visibleNodeRows() {
          return rows.filter(function (row) { return row.kind === 'node' })
        }

        function rowById(nodeId) {
          var list = visibleNodeRows()
          for (var index = 0; index < list.length; index += 1) if (list[index].id === nodeId) return list[index]
          return undefined
        }

        function scrollRowIntoView(nodeId, center) {
          try {
            if (typeof document === 'undefined') return
            var root = containerRef.current
            if (root === null || root === undefined) return
            var element = root.querySelector('[data-node-id="' + nodeId + '"]')
            if (element !== null && element !== undefined && typeof element.scrollIntoView === 'function') {
              element.scrollIntoView(center === true ? { block: 'center' } : { block: 'nearest' })
            }
          } catch (error) {
            // Scrolling is decoration; never throw from it.
          }
        }

        function selectNode(nodeId, options) {
          var opts = options || {}
          var node = model.nodesById[nodeId]
          if (node === undefined) return
          var patch = { selectedId: nodeId, focusedId: nodeId }
          if (isNarrowView()) {
            patch.drawerOpen = true
            lastFocusDescriptorRef.current = { nodeId: nodeId }
          }
          update(patch)
          if (opts.scroll === true) scrollRowIntoView(nodeId, true)
        }

        function focusFirstIn(element) {
          if (element === null || element === undefined) return
          var first = element.querySelector('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])')
          if (first !== null && first !== undefined && typeof first.focus === 'function') {
            try { first.focus({ preventScroll: true }); return } catch (error) { /* fall through */ }
          }
          if (typeof element.focus === 'function') {
            try { element.focus({ preventScroll: true }) } catch (error) { /* noop */ }
          }
        }

        // O2: clear stale drawer flags when the pane widens into inline columns.
        React.useEffect(function () {
          var clearDrawer = showDetailColumn === true && state.drawerOpen === true
          var clearFilters = containerSize === 'wide' && state.filtersOpen === true
          if (!clearDrawer && !clearFilters) return
          setState(function (previous) {
            var next = Object.assign({}, previous)
            if (clearDrawer) next.drawerOpen = false
            if (clearFilters) next.filtersOpen = false
            return next
          })
        }, [showDetailColumn, containerSize, state.drawerOpen, state.filtersOpen])

        React.useEffect(function () {
          if (typeof document === 'undefined') return
          if (detailDrawerOpen === true || filtersDrawerOpen === true) {
            drawerWasOpenRef.current = true
            focusFirstIn(detailDrawerOpen === true ? detailDrawerRef.current : filtersDrawerRef.current)
            return
          }
          if (drawerWasOpenRef.current === true) {
            drawerWasOpenRef.current = false
            var descriptor = lastFocusDescriptorRef.current
            var trigger = null
            try {
              if (descriptor !== null && descriptor !== undefined) {
                trigger = descriptor.nodeId !== undefined
                  ? document.querySelector('[data-node-id="' + descriptor.nodeId + '"]')
                  : document.querySelector('[data-focus-key="' + descriptor.focusKey + '"]')
              }
              if (trigger === null && lastFocusRef.current !== null && lastFocusRef.current.isConnected === true) trigger = lastFocusRef.current
            } catch (error) { trigger = null }
            if (trigger !== null && trigger !== undefined && typeof trigger.focus === 'function') {
              try { trigger.focus({ preventScroll: true }) } catch (error) { /* noop */ }
            }
          }
        }, [detailDrawerOpen, filtersDrawerOpen, state.selectedId, containerSize])

        function toggleNode(nodeId) {
          var collapsed = state.collapsed.slice()
          var index = collapsed.indexOf(nodeId)
          if (index >= 0) collapsed.splice(index, 1)
          else collapsed.push(nodeId)
          update({ collapsed: collapsed })
          persistPrefs({ collapsed: collapsed })
        }

        function expandAll() {
          update({ collapsed: [] })
          persistPrefs({ collapsed: [] })
        }

        function collapseAll() {
          var collapsed = []
          for (var index = 0; index < model.nodes.length; index += 1) {
            var node = model.nodes[index]
            var children = model.childrenById[node.id] || []
            if (children.length > 0) collapsed.push(node.id)
          }
          update({ collapsed: collapsed })
          persistPrefs({ collapsed: collapsed })
        }

        function setDensity(density) {
          if (DENSITIES.indexOf(density) < 0) return
          update({ density: density })
          persistPrefs({ density: density })
        }

        function setSearch(value) {
          update({ search: value })
        }

        function pickFilter(group, value) {
          var filters = Object.assign({}, state.filters)
          filters[group] = value
          update({ filters: filters })
        }

        function toggleRole(role) {
          var roles = state.filters.roles.slice()
          var index = roles.indexOf(role)
          if (index >= 0) roles.splice(index, 1)
          else roles.push(role)
          var filters = Object.assign({}, state.filters, { roles: roles })
          update({ filters: filters })
        }

        function resetFilters() {
          update({ filters: emptyFilters(), search: '' })
        }

        function closeDetail() {
          update({ drawerOpen: false, selectedId: null, focusedId: null })
        }

        React.useEffect(function () {
          var broken = probeSessionList(ctx)
          var nextError = broken.error === null ? null : { code: broken.error.code, message: broken.error.message }
          var current = state.liveError
          var same = (nextError === null && current === null) || (nextError !== null && current !== null && current.code === nextError.code && current.message === nextError.message)
          if (same === true) return
          setState(function (previous) { return Object.assign({}, previous, { liveError: nextError }) })
        }, [liveSnapshot, state.liveRetry])

        function retryLive() {
          update({ liveRetry: (state.liveRetry || 0) + 1 })
          try {
            if (ctx !== null && ctx !== undefined && ctx.sessions !== undefined && typeof ctx.sessions.refresh === 'function') {
              var pending = ctx.sessions.refresh()
              if (pending !== null && pending !== undefined && typeof pending.then === 'function') {
                pending.then(function () {
                  if (mountedRef.current !== true) return
                  var again = probeSessionList(ctx)
                  setState(function (previous) { return Object.assign({}, previous, { liveError: again.error }) })
                }).catch(function (error) {
                  if (mountedRef.current !== true) return
                  setState(function (previous) { return Object.assign({}, previous, { liveError: { code: 'subscription-error', message: errorText(error) } }) })
                })
                return
              }
            }
            var probe = probeSessionList(ctx)
            update({ liveError: probe.error })
          } catch (error) {
            update({ liveError: { code: 'subscription-error', message: errorText(error) } })
          }
        }

        // ---- red line ③: open session ------------------------------------
        function targetSessionIdOf(target) {
          if (target === null || target === undefined) return ''
          if (target.kind === 'session') return target.sessionId
          return target.address !== undefined && target.address !== null && typeof target.address.childSessionId === 'string' ? target.address.childSessionId : ''
        }

        function decideOpen(node) {
          if (node === null || node === undefined) return { allowed: false, reasonKey: 'detail.openSession.unmappedTip', target: null }
          var target = modeTargetOf(node)
          if (target === undefined) return { allowed: false, reasonKey: 'detail.openSession.unmappedTip', target: null }
          return { allowed: true, reasonKey: null, target: target }
        }

        function currentOpenDecision() {
          return decideOpen(selected)
        }

        async function requestOpenSession() {
          var decision = currentOpenDecision()
          if (decision.allowed !== true) {
            pushToast(t('detail.openSession.unmappedTip'))
            return { ok: false, code: 'disabled' }
          }
          var result = await openSessionSafe(ctx, decision.target, { t: t })
          if (result.ok === true) {
            revealTeamworkPane(ctx, targetSessionIdOf(decision.target))
            pushToast(t('toast.opened'))
          }
          return result
        }

        // ---- clipboard ----------------------------------------------------
        function copyText(value, okKey) {
          var text = String(value === undefined || value === null ? '' : value)
          var done = function (ok) { pushToast(t(ok ? (okKey || 'toast.copy.ok') : 'toast.copy.fail')) }
          try {
            if (typeof navigator !== 'undefined' && navigator.clipboard !== undefined && typeof navigator.clipboard.writeText === 'function') {
              navigator.clipboard.writeText(text).then(function () { done(true) }).catch(function () { done(false) })
              return
            }
          } catch (error) {
            done(false)
            return
          }
          done(false)
        }

        // ---- keyboard -----------------------------------------------------
        function isEditableTarget(target) {
          if (target === null || target === undefined) return false
          var tag = String(target.tagName || '').toUpperCase()
          return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable === true
        }

        function focusSearch() {
          try {
            var element = searchRef.current
            if (element !== null && element !== undefined && typeof element.focus === 'function') element.focus()
          } catch (error) { /* focus is best effort */ }
        }

        function handleEscape() {
          if (detailDrawerOpen === true) { update({ drawerOpen: false }); return }
          if (filtersDrawerOpen === true) { update({ filtersOpen: false }); return }
          if (state.selectedId !== null) { closeDetail(); return }
        }

        function moveFocus(delta) {
          var list = visibleNodeRows()
          if (list.length === 0) return
          var index = -1
          var domFocusId = null
          try {
            if (typeof document !== 'undefined' && document.activeElement !== null && typeof document.activeElement.getAttribute === 'function') {
              domFocusId = document.activeElement.getAttribute('data-node-id')
            }
          } catch (error) { domFocusId = null }
          for (var cursor = 0; cursor < list.length; cursor += 1) {
            if (domFocusId !== null && list[cursor].id === domFocusId) { index = cursor; break }
            if (list[cursor].id === state.focusedId || list[cursor].id === state.selectedId) { index = cursor }
          }
          var next = index < 0 ? 0 : Math.max(0, Math.min(list.length - 1, index + delta))
          var target = list[next]
          if (target === undefined) return
          update({ focusedId: target.id, selectedId: target.id })
          scrollRowIntoView(target.id, false)
        }

        function handleTreeKeyDown(event) {
          if (event === null || event === undefined) return
          var key = event.key
          if (key === '/' && isEditableTarget(event.target) !== true) {
            event.preventDefault()
            focusSearch()
            return
          }
          if (key === 'Escape') { handleEscape(); return }
          if (key === 'ArrowDown') { event.preventDefault(); moveFocus(1); return }
          if (key === 'ArrowUp') { event.preventDefault(); moveFocus(-1); return }
          if (key === 'Home') { event.preventDefault(); var first = visibleNodeRows()[0]; if (first !== undefined) { update({ focusedId: first.id, selectedId: first.id }); scrollRowIntoView(first.id, false) } return }
          if (key === 'End') { event.preventDefault(); var list = visibleNodeRows(); var last = list[list.length - 1]; if (last !== undefined) { update({ focusedId: last.id, selectedId: last.id }); scrollRowIntoView(last.id, false) } return }
          if (key === 'ArrowRight' || key === 'Enter' || key === ' ') {
            var focusedId = state.focusedId !== null ? state.focusedId : state.selectedId
            if (focusedId === null || focusedId === undefined) return
            var row = rowById(focusedId)
            if (row === undefined) return
            if (key === 'ArrowRight') {
              event.preventDefault()
              if (row.hasChildren && row.expanded !== true) toggleNode(focusedId)
              else if (row.hasChildren) {
                var kids = model.childrenById[focusedId] || []
                var firstKid = kids.length > 0 ? model.nodesById[kids[0]] : undefined
                if (firstKid !== undefined) { update({ focusedId: firstKid.id, selectedId: firstKid.id }); scrollRowIntoView(firstKid.id, false) }
              }
              return
            }
            event.preventDefault()
            selectNode(focusedId, { scroll: false })
            return
          }
          if (key === 'ArrowLeft') {
            event.preventDefault()
            var currentId = state.focusedId !== null ? state.focusedId : state.selectedId
            if (currentId === null || currentId === undefined) return
            var currentRow = rowById(currentId)
            if (currentRow === undefined) return
            if (currentRow.hasChildren && currentRow.expanded === true) { toggleNode(currentId); return }
            var currentNode = model.nodesById[currentId]
            if (currentNode !== undefined && currentNode.parent !== null && model.nodesById[currentNode.parent] !== undefined) {
              update({ focusedId: currentNode.parent, selectedId: currentNode.parent })
              scrollRowIntoView(currentNode.parent, false)
            }
          }
        }

        function onSearchKeyDown(event) {
          if (event === null || event === undefined) return
          if (event.key === 'Enter') {
            event.preventDefault()
            jumpToMatch(1)
          } else if (event.key === 'Escape') {
            event.preventDefault()
            update({ search: '' })
            try { if (event.target !== null && event.target !== undefined && typeof event.target.blur === 'function') event.target.blur() } catch (error) { /* noop */ }
          }
        }

        function jumpToMatch(direction) {
          var list = visibleNodeRows().filter(function (row) { return row.matched === true })
          if (list.length === 0) return
          var index = -1
          for (var cursor = 0; cursor < list.length; cursor += 1) if (list[cursor].id === state.selectedId) { index = cursor; break }
          var next = index < 0 ? 0 : (index + direction + list.length) % list.length
          var target = list[next]
          update({ selectedId: target.id, focusedId: target.id })
          scrollRowIntoView(target.id, true)
        }

        // Focus mirror: keep the DOM focus on the roving row after re-render
        // (T84: no focus loss on filter/refresh; T61: no auto-scroll unless a
        // scroll target was explicitly requested).
        React.useEffect(function () {
          if (state.focusedId === null) return
          if (detailDrawerOpen === true) return
          if (typeof document === 'undefined') return
          var root = containerRef.current
          if (root === null || root === undefined) return
          var element = root.querySelector('[data-node-id="' + state.focusedId + '"]')
          if (element !== null && element !== undefined && document.activeElement !== element && typeof element.focus === 'function') {
            try { element.focus({ preventScroll: true }) } catch (error) { /* older webviews */ }
          }
          if (state.scrollTarget !== null) {
            scrollRowIntoView(state.scrollTarget, true)
            setState(function (previous) { return Object.assign({}, previous, { scrollTarget: null }) })
          }
        }, [state.focusedId, state.scrollTarget, detailDrawerOpen])

        // Provide the test/automation surface once per render (read-only).
        setTestApi({
          state: state,
          model: model,
          rows: rows,
          derived: derived,
          size: containerSize,
          width: width,
          handlers: {
            selectNode: selectNode,
            toggleNode: toggleNode,
            expandAll: expandAll,
            collapseAll: collapseAll,
            setDensity: setDensity,
            setSearch: setSearch,
            pickFilter: pickFilter,
            toggleRole: toggleRole,
            resetFilters: resetFilters,
            requestOpenSession: requestOpenSession,
            decideOpen: decideOpen,
            copyText: copyText,
          },
        })


        // ---- render helpers ----------------------------------------------
        function renderHeader() {
          return h('header', { className: 'tw-header' },
            h('div', { className: 'tw-brand' },
              h('span', { className: 'tw-brand-mark' }, icon('tree', h)),
              h('span', { className: 'tw-brand-name' }, t('app.title')),
              h('span', { className: 'tw-brand-sub' }, t('app.subtitle'))))
        }

        function renderSegment(testid, label, options, current, onPick) {
          return h('div', { className: 'tw-seg', role: 'group', 'aria-label': label, 'data-testid': testid },
            options.map(function (option) {
              return h('button', {
                key: option.value,
                type: 'button',
                'aria-pressed': current === option.value ? 'true' : 'false',
                'data-value': option.value,
                'data-focus-key': testid + '-' + option.value,
                title: option.title === undefined ? null : option.title,
                onClick: function () { onPick(option.value) },
              }, option.label + (option.count === undefined ? '' : ' ' + option.count))
            }))
        }

        function mappingOptions() {
          var counts = derived.mappingCounts
          return [
            { value: 'all', label: t('filters.all') },
            { value: 'mapped', label: t('filters.mapped'), count: counts.mapped },
            { value: 'unmapped', label: t('filters.unmapped'), count: counts.unmapped },
          ]
        }

        function roleOptions() {
          var counts = {}
          for (var index = 0; index < model.nodes.length; index += 1) {
            var role = model.nodes[index].role
            counts[role] = (counts[role] || 0) + 1
          }
          return Object.keys(counts).sort(function (left, right) {
            return counts[right] - counts[left] || left.localeCompare(right)
          }).map(function (role) { return { role: role, count: counts[role] } })
        }

        function renderFiltersContent() {
          var mapping = derived.mappingCounts
          var roles = roleOptions()
          var topLevel = model.rootIds.length
          return h('div', { className: 'tw-filters', 'aria-label': t('aria.filters') },
            h('div', null,
              h('div', { className: 'tw-filters-title' }, t('filters.runtime')),
              h('div', { className: 'tw-defs-mini' },
                h('div', null, h('span', null, t('filters.agents')), h('b', null, model.nodes.length)),
                h('div', null, h('span', null, t('filters.toplevel')), h('b', null, topLevel)),
                h('div', null, h('span', null, t('filters.roles')), h('b', null, roles.length)),
                h('div', null,
                  h('span', null, t('filters.mapping')),
                  h('b', null, mapping.mapped + '/' + model.nodes.length)))),
            h('p', { className: 'tw-filters-source', style: { margin: 0, fontSize: '10.5px', color: 'var(--tw-text-tertiary)' } },
              t('filters.source.live')),
            h('div', null,
              h('div', { className: 'tw-filters-head' },
                h('span', { className: 'tw-filters-title' }, t('filters.heading')),
                h('button', { type: 'button', className: 'tw-textbtn', disabled: activeFilters !== true, onClick: resetFilters }, t('filters.reset'))),
              h('div', { style: { fontSize: '10.5px', color: 'var(--tw-text-tertiary)', margin: '8px 0 3px' } }, t('filters.mapping.group')),
              renderSegment('teamwork-filter-mapping', t('filters.mapping.group'), mappingOptions(), state.filters.mapping, function (value) { pickFilter('mapping', value) }),
            ),

            h('div', null,
              h('div', { className: 'tw-filters-head' },
                h('span', { className: 'tw-filters-title' }, t('filters.roles.group')),
                h('span', { style: { fontSize: '10px', color: 'var(--tw-text-tertiary)' } }, roles.length && typeof roles.length === 'number' ? String(roles.length) : '')),
              h('div', { className: 'tw-rolelist', role: 'group', 'aria-label': t('filters.roles.group') },
                roles.map(function (role) {
                  var selectedRole = state.filters.roles.indexOf(role.role) >= 0
                  return h('button', {
                    key: 'role-' + role.role,
                    type: 'button',
                    className: 'tw-role',
                    role: 'checkbox',
                    'aria-checked': selectedRole ? 'true' : 'false',
                    'data-testid': 'teamwork-role-' + role.role,
                    'data-focus-key': 'role-' + role.role,
                    onClick: function () { toggleRole(role.role) },
                  },
                  h('span', { className: 'tw-check', 'aria-hidden': 'true' }, selectedRole ? '✓' : ''),
                  h('span', { className: 'tw-role-name', title: role.role }, role.role),
                  h('span', { className: 'tw-role-count' }, String(role.count)))
                }))),
            h('div', null,
              h('div', { className: 'tw-filters-title', style: { marginBottom: '4px' } }, t('filters.legend')),
              h('div', { className: 'tw-legend' },
                [
                  { key: 'run', color: 'var(--tw-success)', text: t('status.running') },
                  { key: 'done', color: 'var(--tw-success)', text: t('status.completed') },
                  { key: 'idle', color: 'var(--tw-text-tertiary)', text: t('status.idle') },
                ].map(function (entry) {
                  return h('span', { key: entry.key },
                    h('i', { className: 'tw-statusdot', 'aria-hidden': 'true' }, h('i', { style: { background: entry.color } })),
                    entry.text)
                }),
                h('span', { className: 'tw-legend-note' }, t('detail.mapping.live.mapped')))))
        }

        function renderToolbar() {
          var densityButtons = DENSITIES.map(function (density) {
            return h('button', {
              key: 'density-' + density,
              type: 'button',
              'aria-pressed': state.density === density ? 'true' : 'false',
              'data-density': String(density),
              'data-focus-key': 'density-' + density,
              title: density === 24 ? t('density.compact') : (density === 30 ? t('density.normal') : t('density.comfy')),
              onClick: function () { setDensity(density) },
            }, density === 24 ? t('density.compact') : (density === 30 ? t('density.normal') : t('density.comfy')))
          })
          return h('div', { className: 'tw-toolbar' },
            h('div', { className: 'tw-searchwrap' },
              h('span', { className: 'tw-search-ico' }, icon('search', h)),
              h('input', {
                ref: searchRef,
                className: 'tw-search',
                type: 'search',
                value: state.search,
                placeholder: t('search.placeholder'),
                'aria-label': t('search.label'),
                'data-testid': 'teamwork-search',
                'data-focus-key': 'search',
                onChange: function (event) { setSearch(event.target.value) },
                onKeyDown: onSearchKeyDown,
              }),
              state.search.length > 0
                ? h('button', { type: 'button', className: 'tw-search-clear', 'aria-label': t('search.clear'), onClick: function () { setSearch('') } }, '×')
                : (containerSize === 'tiny' ? null : h('span', { className: 'tw-search-kbd', 'aria-hidden': 'true' }, t('kbd.search')))),
            h('button', { type: 'button', className: 'tw-iconbtn', 'data-testid': 'teamwork-expand-all', 'data-focus-key': 'expand-all', title: t('toolbar.expand'), 'aria-label': t('toolbar.expand'), onClick: expandAll }, icon('expand', h)),
            h('button', { type: 'button', className: 'tw-iconbtn', 'data-testid': 'teamwork-collapse-all', 'data-focus-key': 'collapse-all', title: t('toolbar.collapse'), 'aria-label': t('toolbar.collapse'), onClick: collapseAll }, icon('collapse', h)),
            h('div', { className: 'tw-density', role: 'group', 'aria-label': t('toolbar.density'), 'data-testid': 'teamwork-density' }, densityButtons),
            h('button', {
              type: 'button',
              className: 'tw-iconbtn tw-filter-launch',
              'data-testid': 'teamwork-filter-launch',
              'data-focus-key': 'filter-launch',
              title: t('toolbar.filters'),
              'aria-label': t('toolbar.filters'),
              'aria-expanded': state.filtersOpen ? 'true' : 'false',
              onClick: function (event) {
                lastFocusDescriptorRef.current = { focusKey: 'filter-launch' }
                update({ filtersOpen: !state.filtersOpen })
              },
            }, icon('filter', h), activeFilters === true ? h('span', { className: 'tw-badge-count' }, '!') : null))
        }

        function siblingInfo(node) {
          var siblings = node.parent === null ? model.rootIds : (model.childrenById[node.parent] || [])
          var index = siblings.indexOf(node.id)
          return { setsize: siblings.length, posinset: index < 0 ? 1 : index + 1 }
        }

        function renderGroupRow(row) {
          var counts = row.counts
          var detail = t('unattached.noParentRecord') + ' ' + counts.noParentRecord + ' · ' + t('unattached.parentUnresolvable') + ' ' + counts.parentUnresolvable
          if (counts.cycle > 0) detail += ' · ' + t('unattached.cycle') + ' ' + counts.cycle
          return h('div', { key: 'group-unattached', className: 'tw-group-head', role: 'treeitem', 'aria-level': 1, 'aria-selected': 'false', 'data-testid': 'teamwork-unattached-group', 'data-node-id': '__unattached__' },
            h('span', null, t('unattached.group') + ' (' + counts.total + ')'),
            h('span', { style: { fontWeight: 400 } }, detail))
        }

        function renderNodeRow(row) {
          var node = row.node
          var isCurrent = node.current === true
          var mapped = nodeIsMapped(node)
          var query = state.search.trim()
          var indents = []
          for (var depthIndex = 0; depthIndex < row.depth; depthIndex += 1) {
            var isLast = depthIndex === row.depth - 1
            var heuristicEdge = isLast && row.evidence === 'heuristic'
            var className = 'tw-indent' + (isLast ? ' tw-elbow' : '') + (heuristicEdge ? ' tw-heur' : '')
            indents.push(h('span', heuristicEdge
              ? {
                key: 'indent-' + depthIndex,
                className: className,
                role: 'img',
                'aria-label': 'heuristic parent',
                'data-testid': 'teamwork-edge-heuristic',
                'data-edge': 'heuristic',
                'data-node-id': node.id,
              }
              : { key: 'indent-' + depthIndex, className: className, 'aria-hidden': 'true' }))
          }
          var chevron = row.hasChildren
            ? h('button', {
              type: 'button',
              className: 'tw-chev',
              tabIndex: -1,
              'aria-expanded': row.expanded ? 'true' : 'false',
              'aria-label': (row.expanded ? t('toolbar.collapse') : t('toolbar.expand')) + ' ' + node.name,
              onClick: function (event) { if (event !== null && event !== undefined && typeof event.stopPropagation === 'function') event.stopPropagation(); toggleNode(node.id) },
            }, icon('chevron', h))
            : h('span', { className: 'tw-chev tw-chev-empty', 'aria-hidden': 'true' }, icon('chevron', h))
          var rowLiveStatus = liveStatusOf(node)
          var liveDotState = rowLiveStatus === null ? 'unknown' : rowLiveStatus.state
          var liveDotColor = rowLiveStatus === null ? 'var(--tw-text-tertiary)' : (rowLiveStatus.state === 'running' || rowLiveStatus.state === 'done' ? 'var(--tw-success)' : 'var(--tw-text-tertiary)')
          var status = h('span', { className: 'tw-statusdot tw-statusdot-live' + (rowLiveStatus === null ? ' tw-statusdot-unknown' : ''), 'data-live-state': liveDotState, 'data-testid': 'teamwork-live-status', title: t(rowLiveStatus === null ? 'status.unknown' : rowLiveStatus.labelKey), 'aria-hidden': 'true' },
            h('i', { style: { background: liveDotColor } }))
          var rowStateText = h('span', { className: 'tw-rowstate', 'data-state': liveDotState }, t(rowLiveStatus === null ? 'status.unknown' : rowLiveStatus.labelKey))
          var nameClass = 'tw-name' + (node.role === 'orchestrator' || node.role === 'sub_orchestrator' || node.role === 'coordinator' ? ' tw-strong' : '')
          var nameNode = h('span', { className: nameClass, title: node.name }, highlight(node.name, query, h, node.id))
          var children = model.childrenById[node.id] || []
          var counts = children.length > 0 ? h('span', { className: 'tw-count', 'aria-hidden': 'true' }, String(children.length)) : null
          var gen = node.gen > 0 && containerSize !== 'tiny' ? h('span', { className: 'tw-chip tw-gen' }, 'gen ' + node.gen) : null
          var currentBadge = isCurrent ? h('span', { className: 'tw-current-badge', 'data-testid': 'teamwork-current-session-row', title: t('detail.current.tip') }, t('detail.current')) : null
          var slot = mapped
            ? h('span', { className: 'tw-slot', 'data-mapped': 'true' },
              h('span', { className: 'tw-slot-bar', 'aria-hidden': 'true' }),
              h('span', {
                className: 'tw-slot-open',
                title: t('detail.openSession'),
                'aria-hidden': 'true',
                onClick: function (event) {
                  if (event !== null && event !== undefined && typeof event.stopPropagation === 'function') event.stopPropagation()
                  selectNode(node.id, { scroll: false })
                  requestOpenFor(node)
                },
              }, '↗'))
            : h('span', { className: 'tw-slot', 'data-mapped': 'false', title: t('detail.openSession.unmappedTip') }, h('span', { className: 'tw-slot-none', 'aria-hidden': 'true' }, '⊘'))
          var info = siblingInfo(node)
          var focused = state.focusedId === null ? state.selectedId === node.id : state.focusedId === node.id
          return h('div', {
            key: node.id,
            className: 'tw-row',
            role: 'treeitem',
            id: 'tw-node-' + node.id,
            tabIndex: focused ? 0 : -1,
            title: node.name,
            'data-testid': 'teamwork-node-' + node.id,
            'data-node-id': node.id,
            'data-mapped': mapped ? 'true' : 'false',
            'data-depth': String(row.depth),
            'data-heuristic': row.evidence === 'heuristic' ? 'true' : 'false',
            'data-current': isCurrent ? 'true' : 'false',
            'aria-level': row.depth + 1,
            'aria-setsize': info.setsize,
            'aria-posinset': info.posinset,
            'aria-selected': state.selectedId === node.id ? 'true' : 'false',
            'aria-expanded': row.hasChildren ? (row.expanded ? 'true' : 'false') : undefined,
            'aria-label': ariaLabelForRow(node, t, isCurrent, row.evidence, rowLiveStatus),
            onClick: function () { selectNode(node.id, { scroll: false }) },
          },
          indents,
          chevron,
          status,
          nameNode,
          rowStateText,
          currentBadge,
          gen,
          counts,
          slot)
        }

        function renderTreeArea() {
          if (liveModel.liveEmpty === true) {
            return h('div', { className: 'tw-emptytree', 'data-testid': 'teamwork-empty', 'data-kind': 'live-empty' },
              icon('tree', h),
              h('h3', null, t('empty.live.title')),
              h('p', null, t('empty.live.body')))
          }
          if (rows.length === 0) {
            return h('div', { className: 'tw-emptytree', 'data-testid': 'teamwork-empty', 'data-kind': 'no-match' },
              icon('search', h),
              h('h3', null, t('empty.tree.title')),
              h('p', null, t('empty.tree.body')),
              h('button', { type: 'button', className: 'tw-btn tw-btn-secondary', onClick: resetFilters }, t('empty.tree.clear')))
          }
          return h('div', { className: 'tw-tree-scroll', onKeyDown: handleTreeKeyDown, 'data-testid': 'teamwork-tree-scroll' },
            h('div', {
              className: 'tw-tree',
              role: 'tree',
              'aria-label': t('aria.tree'),
              'data-testid': 'teamwork-tree',
              'data-mode': 'live',
              'data-node-count': String(model.nodes.length),
            }, rows.map(function (row) { return row.kind === 'group' ? renderGroupRow(row) : renderNodeRow(row) })))
        }

        function renderChips(node) {
          var chips = []
          var live = liveStatusOf(node)
          if (live !== null) {
            chips.push(h('span', { key: 'live', className: 'tw-chip tw-chip-live', 'data-state': live.state, 'data-testid': 'teamwork-live-status', title: t('status.live.tip') },
              h('span', { className: 'tw-live-dot', 'aria-hidden': 'true' }),
              t(live.labelKey)))
          } else {
            chips.push(h('span', { key: 'live', className: 'tw-chip tw-chip-live tw-chip-live-unknown', 'data-state': 'unknown', 'data-testid': 'teamwork-live-status', title: t('status.live.tip') },
              h('span', { className: 'tw-live-dot', 'aria-hidden': 'true' }),
              t('status.unknown')))
          }
          if (nodeIsMapped(node)) {
            chips.push(h('span', { key: 'mapping', className: 'tw-chip tw-chip-mode', 'data-state': 'success' }, '✓ ' + t('filters.mapped')))
          } else {
            chips.push(h('span', { key: 'mapping', className: 'tw-chip tw-chip-mode', 'data-state': 'idle' }, '⊘ ' + t('filters.unmapped')))
          }
          if (node.current === true) {
            chips.push(h('span', { key: 'current', className: 'tw-chip tw-chip-current', 'data-testid': 'teamwork-current-session-chip', title: t('detail.current.tip') }, '◉ ' + t('detail.current')))
          }
          if (typeof node.role === 'string' && node.role.length > 0) chips.push(h('span', { key: 'role', className: 'tw-chip tw-chip-role', title: roleTitle(languageOf(props), node.role) }, node.role))
          if (node.gen > 0) chips.push(h('span', { key: 'gen', className: 'tw-chip tw-chip-gen' }, 'gen ' + node.gen))
          return h('div', { className: 'tw-chips' }, chips)
        }

        function renderBreadcrumb(node) {
          var chain = ancestorsOf(model, node.id)
          var items = []
          for (var index = 0; index < chain.length; index += 1) {
            var ancestor = chain[index]
            items.push(h('button', {
              key: 'crumb-' + ancestor.id,
              type: 'button',
              onClick: function (targetId) {
                return function () { selectNode(targetId, { scroll: true }) }
              }(ancestor.id),
            }, ancestor.name))
            items.push(h('span', { key: 'sep-' + ancestor.id, 'aria-hidden': 'true' }, '/'))
          }
          items.push(h('span', { key: 'self' }, node.name))
          return h('div', { className: 'tw-breadcrumb' }, items)
        }

        function renderDetailHead(node) {
          var decision = decideOpen(node)
          var openTitle = decision.allowed ? t('detail.openSession') : t('detail.openSession.unmappedTip')
          var copySessionVisible = nodeIsMapped(node)
          return h('div', { className: 'tw-detail-head' },
            h('div', { className: 'tw-detail-titleline' },
              isNarrowView() ? h('button', { type: 'button', className: 'tw-iconbtn', 'aria-label': t('detail.back'), title: t('detail.back'), onClick: closeDetail }, '‹') : null,
              h('h2', { className: 'tw-detail-title' }, node.name),
              h('div', { className: 'tw-detail-actions' },
                h('button', { type: 'button', className: 'tw-iconbtn', title: t('detail.copy'), 'aria-label': t('detail.copy'), onClick: function () { copyText(node.name) } }, icon('copy', h)),
                h('button', { type: 'button', className: 'tw-iconbtn', title: t('detail.close'), 'aria-label': t('detail.close'), onClick: closeDetail }, icon('close', h)))),
            renderBreadcrumb(node),
            renderChips(node),
            h('div', { className: 'tw-detail-buttons' },
              h('button', {
                type: 'button',
                className: 'tw-btn tw-btn-primary',
                'data-testid': 'teamwork-open-session',
                disabled: decision.allowed !== true,
                title: openTitle,
                onClick: function () { requestOpenSession() },
              }, icon('external', h), t('detail.openSession')),
              h('button', { type: 'button', className: 'tw-btn tw-btn-secondary', onClick: function () { copyText(node.name) } }, t('detail.copy')),
              copySessionVisible ? h('button', { type: 'button', className: 'tw-btn tw-btn-secondary', onClick: function () { copyText(node.sessionId) } }, t('detail.copySession')) : null))
        }

        function renderOverviewDefs(node) {
          var chain = ancestorsOf(model, node.id)
          var parentNode = node.parent !== null ? model.nodesById[node.parent] : undefined
          var children = model.childrenById[node.id] || []
          var defs = []
          defs.push(h('dt', { key: 'dt-role' }, t('detail.meta.role')))
          defs.push(h('dd', { key: 'dd-role' }, node.role || t('detail.notRecorded')))
          defs.push(h('dt', { key: 'dt-gen' }, t('detail.meta.gen')))
          defs.push(h('dd', { key: 'dd-gen' }, node.gen > 0 ? 'gen ' + node.gen : t('detail.notRecorded')))
          defs.push(h('dt', { key: 'dt-level' }, t('detail.meta.level')))
          defs.push(h('dd', { key: 'dd-level' }, String(node.depth === null ? 0 : node.depth + 1)))
          defs.push(h('dt', { key: 'dt-parent' }, t('detail.meta.parent')))
          defs.push(h('dd', { key: 'dd-parent' }, parentNode === undefined ? t('detail.notRecorded') : h('button', {
            type: 'button',
            onClick: function () { selectNode(parentNode.id, { scroll: true }) },
          }, parentNode.name)))
          defs.push(h('dt', { key: 'dt-children' }, t('detail.meta.children')))
          defs.push(h('dd', { key: 'dd-children' }, children.length === 0 ? t('detail.leaf') : String(children.length) + ' ' + t('detail.nodes')))
          defs.push(h('dt', { key: 'dt-verdict' }, t('detail.meta.verdict')))
          defs.push(h('dd', { key: 'dd-verdict' }, verdictLabel(t, node.verdict)))
          if (node.milestone !== null) {
            defs.push(h('dt', { key: 'dt-milestone' }, t('detail.meta.milestone')))
            defs.push(h('dd', { key: 'dd-milestone' }, node.milestone))
          }
          defs.push(h('dt', { key: 'dt-updated' }, t('detail.meta.updated')))
          defs.push(h('dd', { key: 'dd-updated' }, node.updatedAt === null ? t('detail.notRecorded') : formatTime(node.updatedAt)))
          return h('dl', { className: 'tw-defs', 'data-breadcrumb': chain.map(function (item) { return item.name }).join('/') }, defs)
        }

        function renderMappingSection(node) {
          if (nodeIsMapped(node)) {
            var childId = typeof node.sessionId === 'string' ? node.sessionId : ''
            var parentId = node.parentSessionId === null || node.parentSessionId === undefined ? '' : String(node.parentSessionId)
            return h('div', null,
              h('div', { className: 'tw-section-title' }, h('span', null, t('detail.mapping.title'))),
              h('div', { className: 'tw-box' },
                h('div', null, h('strong', null, t('detail.mapping.child')), ': ', childId),
                parentId.length > 0 ? h('div', null, h('strong', null, t('detail.mapping.parent')), ': ', parentId) : null,
                h('div', null, h('strong', null, t('detail.mapping.mode')), ': ', normalizeAddressMode(node.sessionMode))),
              h('p', { style: { margin: '6px 0 0', fontSize: '10.5px', color: 'var(--tw-text-tertiary)' } }, t('detail.mapping.live.mapped')))
          }
          return h('div', null,
            h('div', { className: 'tw-section-title' }, h('span', null, t('detail.mapping.title'))),
            h('div', { className: 'tw-box' }, t('detail.mapping.live.unmapped')))
        }

        function renderChildrenSection(node) {
          var children = (model.childrenById[node.id] || []).map(function (childId) { return model.nodesById[childId] }).filter(function (child) { return child !== undefined })
          var body = children.length === 0
            ? h('div', { style: { fontSize: '11.5px', color: 'var(--tw-text-tertiary)' } }, t('detail.leaf'))
            : h('div', { className: 'tw-children' }, children.map(function (child) {
              var childChildren = model.childrenById[child.id] || []
              var childLive = liveStatusOf(child)
              var childDotColor = childLive === null ? 'var(--tw-text-tertiary)' : (childLive.state === 'running' || childLive.state === 'done' ? 'var(--tw-success)' : 'var(--tw-text-tertiary)')
              return h('button', {
                key: 'child-' + child.id,
                type: 'button',
                className: 'tw-child',
                onClick: function () { selectNode(child.id, { scroll: true }) },
              },
              h('span', { className: 'tw-statusdot', 'aria-hidden': 'true' },
                h('i', { style: { background: childDotColor } })),
              h('span', { className: 'tw-child-name', title: child.name }, child.name),
              childChildren.length > 0 ? h('span', { className: 'tw-count' }, String(childChildren.length)) : null)
            }))
          return h('div', null,
            h('div', { className: 'tw-section-title' },
              h('span', null, t('detail.children.title')),
              h('span', { style: { fontWeight: 400 } }, String(children.length) + ' ' + t('detail.nodes'))),
            body)
        }

        function renderOverviewTab(node) {
          return h('div', null,
            renderOverviewDefs(node),
            renderMappingSection(node),
            renderChildrenSection(node))
        }

        function renderDetailScroll(node) {
          return h('div', { className: 'tw-detail-scroll' }, renderOverviewTab(node))
        }

        function renderDetailFooter() {
          return h('div', { className: 'tw-detail-foot' }, t('detail.footer.live'))
        }

        function renderDetailEmpty() {
          return h('div', { className: 'tw-detail-empty', 'data-testid': 'teamwork-detail-empty' },
            icon('leaf', h),
            h('h3', null, t('detail.empty.title')),
            h('p', null, t('detail.empty.body')),
            h('p', { className: 'tw-kbd-hint' }, t('detail.empty.kbd')))
        }

        function renderDetailColumn() {
          return h('aside', { className: 'tw-detail', 'aria-label': t('aria.detail'), 'data-testid': 'teamwork-detail' },
            selected === undefined || selected === null
              ? renderDetailEmpty()
              : [renderDetailHead(selected), renderDetailScroll(selected), renderDetailFooter()])
        }

        function renderStatusBar() {
          var mapping = derived.mappingCounts
          var mappingText = String(mapping.mapped) + ' ' + t('status.mapped') + ' · ' + String(mapping.unmapped) + ' ' + t('status.unmapped')
          return h('div', { className: 'tw-statusbar', role: 'status', 'aria-live': 'polite', 'data-testid': 'teamwork-statusbar' },
            h('span', null, h('span', { className: 'tw-strong' }, String(model.nodes.length)), ' ', t('status.nodes')),
            h('span', { 'data-testid': 'teamwork-statusbar-counts' }, t('status.showing'), ' ', h('span', { className: 'tw-strong' }, String(derived.visibleCount)), ' / ', t('status.totalPrefix'), String(model.nodes.length), ' ', t('status.nodes')),
            h('span', null, t('status.liveMode') + ' · ' + mappingText),
            h('span', { className: 'tw-spacer' }),
            h('span', null, t('status.updated') + ' ' + t('status.liveMode')),
            h('span', { 'data-testid': 'teamwork-statusbar-mode' }, 'live'))
        }

        function renderToasts() {
          if (state.toasts.length === 0) return null
          return h('div', { className: 'tw-toastwrap', role: 'status', 'aria-live': 'polite', 'data-testid': 'teamwork-toast' },
            state.toasts.map(function (toast) { return h('div', { key: toast.id, className: 'tw-toast' }, toast.text) }))
        }

        function renderScrim() {
          if (detailDrawerOpen !== true && filtersDrawerOpen !== true) return null
          return h('div', { className: 'tw-scrim', 'aria-hidden': 'true', onClick: function () { update({ drawerOpen: false, filtersOpen: false }) } })
        }

        function renderFiltersDrawer() {
          if (filtersDrawerOpen !== true) return null
          return h('div', { className: 'tw-drawer tw-drawer-filters', role: 'dialog', 'aria-label': t('aria.filters'), 'data-testid': 'teamwork-filters-drawer', ref: filtersDrawerRef, tabIndex: -1 },
            h('div', { className: 'tw-drawer-head' },
              h('span', null, t('filters.heading')),
              h('button', { type: 'button', className: 'tw-iconbtn', 'aria-label': t('filters.close'), title: t('filters.close'), 'data-testid': 'teamwork-filters-close', onClick: function () { update({ filtersOpen: false }) } }, icon('close', h))),
            renderFiltersContent())
        }

        function renderDetailDrawer() {
          if (detailDrawerOpen !== true) return null
          return h('div', { className: 'tw-drawer tw-drawer-detail', role: 'dialog', 'aria-label': t('aria.detail'), 'data-testid': 'teamwork-detail-drawer', ref: detailDrawerRef, tabIndex: -1 },
            renderDetailHead(selected),
            renderDetailScroll(selected),
            renderDetailFooter())
        }

        function requestOpenFor(node) {
          var decision = decideOpen(node)
          if (decision.allowed !== true) {
            pushToast(t('detail.openSession.unmappedTip'))
            return Promise.resolve({ ok: false, code: 'disabled' })
          }
          return openSessionSafe(ctx, decision.target, { t: t }).then(function (result) {
            if (result.ok === true) {
              revealTeamworkPane(ctx, targetSessionIdOf(decision.target))
              pushToast(t('toast.opened'))
            }
            return result
          })
        }

        function onRootKeyDown(event) {
          if (event === null || event === undefined) return
          if (event.key === 'Escape') handleEscape()
        }

        return h('div', {
          className: 'tw-root',
          ref: measureContainer,
          'data-size': containerSize,
          'data-mode': 'live',
          'data-density': String(state.density),
          'data-testid': 'teamwork-root',
          style: { '--tw-row-h': state.density + 'px' },
          onKeyDown: onRootKeyDown,
        },
        renderHeader(),
        h('div', { className: 'tw-body' },
          containerSize === 'wide' ? renderFiltersContent() : null,
          h('div', { className: 'tw-treecol' },
            renderToolbar(),
            liveBroken ? h('div', { className: 'tw-live-error', role: 'alert', 'data-testid': 'teamwork-live-error' },
              h('span', null, t('error.subscription')),
              h('button', { type: 'button', className: 'tw-textbtn', 'data-testid': 'teamwork-live-retry', onClick: retryLive }, t('error.subscription.retry'))) : null,
            renderTreeArea()),
          showDetailColumn ? renderDetailColumn() : null,
          renderScrim(),
          renderFiltersDrawer(),
          renderDetailDrawer()),
        renderStatusBar(),
        renderToasts())
      }

      return TeamworkPaneBody
    }

    var lastTestApi = null
    function setTestApi(api) { lastTestApi = api }


    // ---------------------------------------------------------------------
    // Pure decision helper exposed for tests and reused by the click path.
    // ---------------------------------------------------------------------
    function decideOpenTarget(node) {
      if (node === null || node === undefined) return { allowed: false, reasonKey: 'detail.openSession.unmappedTip', target: null }
      var target = modeTargetOf(node)
      if (target === undefined) return { allowed: false, reasonKey: 'detail.openSession.unmappedTip', target: null }
      return { allowed: true, reasonKey: null, target: target }
    }

    /** Register the client ActionSpec /teamwork-tree (bare invocation only). */
    function registerClientAction(ctx) {
      var commandUi = ctx !== undefined && ctx !== null ? ctx.commandUi : undefined
      if (commandUi === undefined || commandUi === null || typeof commandUi.register !== 'function') return null
      return commandUi.register({
        name: 'teamwork-tree',
        label: function () { return translate(languageOf({}), 'action.teamworkTree') },
        description: function () { return translate(languageOf({}), 'action.teamworkTree.desc') },
        available: function () { return true },
        ui: {
          kind: 'action',
          run: function (session) {
            var sessionId = session !== null && session !== undefined ? session.sessionId : undefined
            void openTeamworkPane(ctx, sessionId)
          },
        },
      })
    }

    // ---------------------------------------------------------------------
    // Plugin face: two-stage pane-tab registration + guide entry + entry event.
    // ---------------------------------------------------------------------
    function apply(ctx) {
      ctx.effect(function () {
        return ctx.locale.register(NS, { zh: DICT.zh, en: DICT.en })
      }, 'dsh-plugin-teamwork: locale')
      ctx.effect(function () {
        return ctx.sidebarRightTabs.register({
          id: TAB_ID,
          kind: TAB_KIND,
          keepMounted: true,
          title: function () { return translate(languageOf({}), 'tab.title') },
          guide: [{
            id: 'tree',
            order: 50,
            title: function () { return translate(languageOf({}), 'guide.title') },
            description: function () { return translate(languageOf({}), 'guide.description') },
          }],
        })
      }, 'dsh-plugin-teamwork: pane-tab type')
      ctx.effect(function () {
        return ctx.slots.inject('sidebar.right.pane.tab', function () {
          return ctx.slots.register({
            name: 'sidebar.right.pane.tab',
            key: TAB_ID,
            locale: NS,
            inject: function (sessionId) { return { sessionId: sessionId } },
          }, makeBody(ctx))
        })
      }, 'dsh-plugin-teamwork: pane-tab body')
      ctx.effect(function () {
        return ctx.slots.inject('sidebar.right.pane.tab.title', function () {
          return ctx.slots.register({
            name: 'sidebar.right.pane.tab.title',
            key: TAB_ID,
            locale: NS,
          }, function TeamworkTabTitle(props) {
            var t = makeT(props)
            return React.createElement('span', { className: 'tw-tabtitle' }, t('tab.title'))
          })
        })
      }, 'dsh-plugin-teamwork: pane-tab title')
      var disposeEntryError = null
      try {
        if (ctx.slots !== undefined && ctx.slots !== null && typeof ctx.slots.onEntryError === 'function') {
          ctx.effect(function () {
            disposeEntryError = ctx.slots.onEntryError(function (slotKey, entry, error) {
              try {
                if (typeof console !== 'undefined' && console.warn) {
                  console.warn('[teamwork] slot entry error', String(slotKey), error !== null && error !== undefined && error.message ? error.message : String(error))
                }
              } catch (inner) { /* diagnostics never throw */ }
            })
            return function () { if (typeof disposeEntryError === 'function') disposeEntryError() }
          }, 'dsh-plugin-teamwork: entry-error probe')
        }
      } catch (error) { /* diagnostics are optional */ }
      // Client ActionSpec: /teamwork-tree, bare-only, zero chat residue.
      var disposeAction = null
      try {
        if (typeof ctx.inject === 'function') {
          ctx.inject(['commandUi'], function (scope) {
            try {
              disposeAction = registerClientAction(scope)
            } catch (error) { disposeAction = null }
          })
        } else {
          disposeAction = registerClientAction(ctx)
        }
      } catch (error) { disposeAction = null }
      ctx.effect(function () {
        return function () { if (typeof disposeAction === 'function') disposeAction() }
      }, 'dsh-plugin-teamwork: client action')
    }

    exports.apply = apply
    exports.inject = ['slots', 'sidebarRightTabs', 'sidebarRight', 'uiWorkspace', 'sessions', 'locale']
    exports.__test = {
      TAB_ID: TAB_ID,
      TAB_KIND: TAB_KIND,
      NS: NS,
      LS_KEY: LS_KEY,
      DENSITIES: DENSITIES,
      DICT: DICT,
      CSS: CSS,
      translate: translate,
      makeT: makeT,
      languageOf: languageOf,
      ensureStyles: ensureStyles,
      normalizeAddressMode: normalizeAddressMode,
      evidenceOfNode: evidenceOfNode,
      nodeIsMapped: nodeIsMapped,
      modeTargetOf: modeTargetOf,
      decideOpenTarget: decideOpenTarget,
      sessionListOf: sessionListOf,
      probeSessionList: probeSessionList,
      roleTitle: roleTitle,
      ROLE_MEANINGS: ROLE_MEANINGS,
      sanitizePrefs: sanitizePrefs,
      liveStatusOf: liveStatusOf,
      sessionModeOf: sessionModeOf,
      catalogOf: catalogOf,
      buildLiveModel: buildLiveModel,
      liveRootIdOf: liveRootIdOf,
      liveSessionPathOf: liveSessionPathOf,
      deriveRows: deriveRows,
      emptyFilters: emptyFilters,
      filtersActive: filtersActive,
      countMapping: countMapping,
      nodeMatchesFilters: nodeMatchesFilters,
      ancestorsOf: ancestorsOf,
      prevalidateJump: prevalidateJump,
      openSessionSafe: openSessionSafe,
      openTeamworkPane: openTeamworkPane,
      registerClientAction: registerClientAction,
      makeBody: makeBody,
      createPrefStore: createPrefStore,
      readLocalPrefs: readLocalPrefs,
      getLastTestApi: function () { return lastTestApi },
      resetLastTestApi: function () { lastTestApi = null },
    }

    return module.exports
  },
})
