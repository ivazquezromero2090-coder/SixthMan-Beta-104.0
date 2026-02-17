/**
 * THE SIXTHMAN - MASTER CONTROL v104.0 "THE MASTER ROSTER"
 * ESTADO: EDICIÓN DE JUGADORES REPARADA | EFFICIENCY VISIBLE SIEMPRE
 * FIX: Persistencia en edición | Renderizado Advanced inclusivo | Cables blindados
 */

// 1. MOTOR DE BASE DE DATOS (Persistencia SM_DB)
const SM_DB = {
    getTeams() {
        const data = localStorage.getItem('sixthman_teams');
        return data ? JSON.parse(data) : [];
    },
    saveTeam(team) {
        if (!team || !team.name) return;
        let teams = this.getTeams();
        const index = teams.findIndex(t => t.name === team.name);
        if (index > -1) teams[index] = team; else teams.push(team);
        localStorage.setItem('sixthman_teams', JSON.stringify(teams));
    },
    sync() {
        const name = localStorage.getItem('sixthman_last_team');
        const team = this.getTeams().find(t => t.name === name);
        if (team) window.gameState.teams.myTeam = team;
        return team;
    }
};

// 2. ESTADO GLOBAL
window.gameState = {
    teams: { 
        myTeam: { name: "SIN EQUIPO", players: [], matches: [] },
        opponent: { score: 0, name: "RIVAL" } 
    },
    timer: { active: false, interval: null },
    currentSelection: { player: null },
    isMatchActive: false,
    tempMatchTeam: null
};

const mobileApp = {
    state: { activeView: 'scout', statTab: 'season' },

    utils: {
        calculateVal(s) {
            if (!s) return 0;
            const pts = (Number(s.fgm||0)*2) + (Number(s.fg3m||0)*3) + Number(s.ftm||0);
            const missed = (Number(s.fga||0) - Number(s.fgm||0)) + (Number(s.fg3a||0) - Number(s.fg3m||0)) + (Number(s.fta||0) - Number(s.ftm||0));
            return pts + Number(s.dreb||0) + Number(s.oreb||0) + Number(s.ast||0) + Number(s.stl||0) + Number(s.blk||0) + (Number(s.frec)||0) - missed - Number(s.tov||0) - Number(s.pf||0);
        },
        getGSc(s) {
            if (!s) return "0.0";
            const pts = (Number(s.fgm||0)*2) + (Number(s.fg3m||0)*3) + Number(s.ftm||0);
            const val = pts + 0.7*Number(s.ast||0) + 0.7*Number(s.oreb||0) + 0.7*Number(s.dreb||0) + Number(s.stl||0) + 0.7*Number(s.blk||0) - 0.7*Number(s.fga||0) - 0.4*Number(s.fta||0) - Number(s.tov||0) - 0.4*Number(s.pf||0);
            return isNaN(val) ? "0.0" : val.toFixed(1);
        },
        formatTime: (sec) => `${Math.floor((sec||0)/60)}:${((sec||0)%60).toString().padStart(2,'0')}`,
        timeToSec: (str) => {
            if(!str) return 0;
            const p = str.toString().split(':');
            return p.length === 2 ? (parseInt(p[0]) * 60) + parseInt(p[1]) : (parseInt(p[0]) * 60 || 0);
        }
    },

    init() { 
        SM_DB.sync();
        this.bindNavigation(); 
        this.showView('scout'); 
    },

    bindNavigation() {
        document.querySelectorAll('.nav-item').forEach(btn => {
            btn.onclick = () => {
                const view = btn.getAttribute('data-view');
                SM_DB.sync(); 
                document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active-nav'));
                btn.classList.add('active-nav');
                if (view === 'setup' && window.gameState.isMatchActive) this.showView('tracker');
                else this.showView(view);
            };
        });
    },

    showView(viewId) {
        this.state.activeView = viewId;
        const viewport = document.getElementById('app-viewport');
        if (!viewport) return;
        viewport.innerHTML = '';
        const container = document.createElement('div');
        container.className = 'animated-fade';
        viewport.appendChild(container);
        
        switch(viewId) {
            case 'scout': this.renderScout(container); break;
            case 'tracker': this.renderTracker(container); break;
            case 'season': this.renderStats(container); break;
            case 'advanced': this.renderAdvanced(container); break;
            case 'hub': this.renderHub(container); break;
            case 'setup_players': this.renderWizardPlayers(container); break;
            case 'setup_details': this.renderWizardDetails(container); break;
            case 'setup_time': this.renderWizardTime(container); break;
        }
    },

    // --- MÓDULO EQUIPOS (CON EDICIÓN REPARADA) ---
    renderScout(c) {
        const teams = SM_DB.getTeams();
        c.innerHTML = `
            <div class="glass-panel">
                <h3>👥 Gestión Equipos</h3>
                <div style="display:flex; gap:8px; margin-bottom:20px;">
                    <input type="text" id="add-team-input-final" placeholder="Nombre Equipo" class="input-pro" style="margin:0;">
                    <button class="btn-pro success" onclick="mobileApp.actions.createTeam()" style="width:100px;">+ CREAR</button>
                </div>
                <div id="team-list">
                    ${teams.map(t => `
                        <div class="glass-panel" style="border-left: 4px solid #3498db; margin-bottom:12px; background:rgba(255,255,255,0.03);">
                            <div style="display:flex; justify-content:space-between; align-items:center;">
                                <strong>${t.name}</strong>
                                <button onclick="mobileApp.actions.deleteTeam('${t.name}')" style="color:#e74c3c; background:none; border:none; font-size:0.6rem;">BORRAR</button>
                            </div>
                            <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px; margin-top:10px;">
                                <button onclick="mobileApp.actions.selectTeam('${t.name}')" class="btn-pro info">VER STATS</button>
                                <button onclick="mobileApp.actions.wizardSelectTeam('${t.name}')" class="btn-pro success">🏀 JUGAR</button>
                            </div>
                            <div style="font-size:0.8rem; background:rgba(0,0,0,0.3); padding:10px; border-radius:10px; margin-top:10px;">
                                ${t.players.map(p=>`<div style="display:flex; justify-content:space-between; margin-bottom:5px; border-bottom:1px solid rgba(255,255,255,0.05);">
                                    <span>#${p.number} <strong>${p.name}</strong></span>
                                    <button onclick="mobileApp.actions.editPlayerPrompt('${t.name}','${p.id}')" style="color:gold; background:none; border:none; padding:0 5px; font-size:0.9rem;">✏️</button>
                                </div>`).join('')}
                                <button onclick="mobileApp.actions.addPlayerPrompt('${t.name}')" class="btn-pro" style="background:none; border:1px dashed #555; color:#2ecc71; margin-top:5px; width:100%; font-size:0.7rem;">+ AÑADIR JUGADOR</button>
                            </div>
                        </div>`).join('')}
                </div>
                <div class="glass-panel" style="margin-top:20px; background:rgba(0,0,0,0.4);">
                    <small style="color:#888;">💾 BACKUP E IMPORTACIÓN</small>
                    <div style="display:grid; grid-template-columns: 1fr 1fr; gap:8px; margin-top:10px;">
                        <button onclick="mobileApp.actions.exportJSON()" class="btn-pro" style="background:#333; font-size:0.7rem;">JSON EXPORT</button>
                        <button onclick="document.getElementById('imp-file').click()" class="btn-pro info" style="font-size:0.7rem;">JSON IMPORT</button>
                        <input type="file" id="imp-file" style="display:none" onchange="mobileApp.actions.importJSON(event)">
                    </div>
                </div>
            </div>`;
    },

    // --- MÓDULO TRACKER (15 BOTONES + SIN PARPADEO) ---
    renderTracker(c) {
        const team = window.gameState.tempMatchTeam;
        const opp = window.gameState.opponent;
        const isTActive = window.gameState.timer.active;
        const onCourt = team ? team.players.filter(p => p.onCourt).length : 0;

        c.innerHTML = `
            <div class="glass-panel" style="display:flex; justify-content:space-around; align-items:center; background:#000; border:1px solid #333;">
                <div style="text-align:center;"><small>NOS</small><br><strong id="nos-live-val" style="font-size:2rem; color:#2ecc71;">${this.actions.getTeamScore()}</strong></div>
                <button onclick="mobileApp.actions.toggleMatchTimer()" style="background:${isTActive?'#e74c3c':'#27ae60'}; border:none; border-radius:50%; width:55px; height:55px; color:white; font-size:1.2rem;">${isTActive?'⏸️':'▶️'}</button>
                <div style="text-align:center;"><small>${opp.name.toUpperCase()}</small><br><strong id="opp-live-val" style="font-size:2rem; color:#e74c3c;">${opp.score}</strong></div>
            </div>

            <div style="display:flex; overflow-x:auto; gap:10px; margin:15px 0; padding-bottom:5px;">
                ${team.players.filter(p => p.isCalled).map(p => `
                    <div style="min-width:95px; text-align:center;">
                        <div onclick="mobileApp.actions.toggleCourt('${p.id}')" style="background:${p.onCourt?'#2ecc71':'#333'}; padding:12px; border-radius:15px; font-size:1.4rem; position:relative; border:2px solid ${p.onCourt?'#fff':'#444'};">
                            ${p.onCourt?'⛹️':'🪑'}
                            <span id="p-pm-${p.id}" style="position:absolute; top:-5px; right:-5px; background:#000; font-size:0.6rem; padding:2px 5px; border-radius:4px; border:1px solid #555;">${(p.stats.pm||0)>=0?'+':''}${p.stats.pm||0}</span>
                        </div>
                        <div onclick="mobileApp.actions.selectPlayer('${p.id}')" style="margin-top:6px; padding:4px; border-radius:8px; background:${window.gameState.currentSelection.player===p.id?'gold':'#111'}; color:${window.gameState.currentSelection.player===p.id?'#000':'#fff'}; font-size:0.75rem; font-weight:bold; height:32px; display:flex; align-items:center; justify-content:center; flex-direction:column; line-height:1;">
                            <span>#${p.number}</span><span>${p.name.split(' ')[0]}</span>
                        </div>
                        <small id="clk-val-${p.id}" onclick="mobileApp.actions.manualTimeEdit('${p.id}')" style="color:#888; font-family:monospace; font-size:0.7rem;">${this.utils.formatTime(p.stats.sec)}</small>
                    </div>`).join('')}
            </div>

            <div id="tracker-grid" style="display:grid; grid-template-columns: repeat(4, 1fr); gap:8px; opacity:${onCourt!==5?0.4:1}; pointer-events:${onCourt!==5?'none':'auto'}">
                <button onclick="mobileApp.actions.record('fgm')" class="btn-pro success">+2</button>
                <button onclick="mobileApp.actions.record('fg3m')" class="btn-pro success">+3</button>
                <button onclick="mobileApp.actions.record('ftm')" class="btn-pro success">TL</button>
                <button onclick="mobileApp.actions.record('ast')" class="btn-pro info" style="background:#8e44ad;">AST</button>
                <button onclick="mobileApp.actions.record('miss2')" class="btn-pro danger">M2</button>
                <button onclick="mobileApp.actions.record('miss3')" class="btn-pro danger">M3</button>
                <button onclick="mobileApp.actions.record('missft')" class="btn-pro danger">MTL</button>
                <button onclick="mobileApp.actions.record('tov')" class="btn-pro warning" style="background:#d35400;">PER</button>
                <button onclick="mobileApp.actions.record('dreb')" class="btn-pro" style="grid-column: span 2; background:#e67e22;">REB.D</button>
                <button onclick="mobileApp.actions.record('oreb')" class="btn-pro" style="grid-column: span 2; background:#d35400;">REB.O</button>
                <button onclick="mobileApp.actions.record('pf')" class="btn-pro danger" style="grid-column: span 2;">F.COM</button>
                <button onclick="mobileApp.actions.record('frec')" class="btn-pro success" style="grid-column: span 2; background:#27ae60;">F.REC</button>
                <button onclick="mobileApp.actions.record('stl')" class="btn-pro info">ROB</button>
                <button onclick="mobileApp.actions.record('blk')" class="btn-pro info">TAP</button>
                <div style="grid-column: span 4; display:grid; grid-template-columns: 1fr 1fr 1fr; gap:5px; margin-top:5px;">
                    <button onclick="mobileApp.actions.addOpponent(1)" class="btn-pro danger" style="background:#501111;">R+1</button>
                    <button onclick="mobileApp.actions.addOpponent(2)" class="btn-pro danger" style="background:#501111;">R+2</button>
                    <button onclick="mobileApp.actions.addOpponent(3)" class="btn-pro danger" style="background:#501111;">R+3</button>
                </div>
            </div>
            <button onclick="mobileApp.showView('setup_time')" class="btn-pro success" style="margin-top:20px; height:55px; font-weight:bold; border:2px solid #fff;">FINALIZAR PARTIDO</button>`;
    },

    // --- ACCIONES CORE (RECONEXIÓN TOTAL) ---
    actions: {
        createTeam() {
            const input = document.getElementById('add-team-input-final');
            const name = input ? input.value.trim() : "";
            if (name) { SM_DB.saveTeam({ name, players: [], matches: [] }); mobileApp.showView('scout'); }
        },

        selectTeam(name) {
            localStorage.setItem('sixthman_last_team', name);
            if (SM_DB.sync()) { mobileApp.state.statTab = 'season'; mobileApp.showView('season'); }
        },

        editPlayerPrompt(teamName, playerId) {
            const teams = SM_DB.getTeams();
            const team = teams.find(t => t.name === teamName);
            const player = team.players.find(p => p.id === playerId);
            const nName = prompt("Nombre:", player.name);
            const nNum = prompt("Dorsal:", player.number);
            if(nName !== null) player.name = nName || player.name;
            if(nNum !== null) player.number = nNum || player.number;
            SM_DB.saveTeam(team);
            mobileApp.showView('scout');
        },

        addPlayerPrompt(teamName) {
            const teams = SM_DB.getTeams();
            const team = teams.find(t => t.name === teamName);
            const n = prompt("Nombre del Jugador:");
            const d = prompt("Dorsal:");
            if(n) {
                team.players.push({ id: 'p'+Date.now(), name: n, number: d, stats: {sec:0}, onCourt:false, isCalled:false });
                SM_DB.saveTeam(team);
                mobileApp.showView('scout');
            }
        },

        // --- MÓDULO EFFICIENCY (FIX: VISIBILIDAD INCLUSIVA) ---
        renderAdvanced(c) {
            const team = SM_DB.sync();
            const isS = mobileApp.state.statTab === 'season';
            if (!team) return c.innerHTML = '<div class="glass-panel">Selecciona equipo.</div>';
            
            let tFGA = 0, tFTA = 0, tTOV = 0;
            team.players.forEach(p => { 
                const s = isS ? mobileApp.actions.getSeasonTotals(p.id, team) : (p.stats || {}); 
                tFGA += (Number(s.fga)||0) + (Number(s.fg3a)||0); tFTA += (Number(s.fta)||0); tTOV += (Number(s.tov||0)); 
            });

            c.innerHTML = `
                <div class="glass-panel">
                    <div style="display:flex; gap:5px; margin-bottom:15px; background:#000; padding:5px; border-radius:10px;">
                        <button onclick="mobileApp.state.statTab='current'; mobileApp.showView('advanced')" class="btn-pro" style="flex:1; background:${!isS?'#3498db':'transparent'}">HOY</button>
                        <button onclick="mobileApp.state.statTab='season'; mobileApp.showView('advanced')" class="btn-pro" style="flex:1; background:${isS?'#3498db':'transparent'}">TOTAL</button>
                    </div>
                    <div style="overflow-x:auto;">
                        <table style="width:100%; font-size:0.65rem; text-align:center; min-width:350px;">
                            <tr style="color:#888; border-bottom:1px solid #444;"><th># JUGADOR</th><th>eFG%</th><th>VAL/40m</th><th>GSc</th><th>USG%</th></tr>
                            ${team.players.map(p => {
                                const s = isS ? mobileApp.actions.getSeasonTotals(p.id, team) : (p.stats || {});
                                const fga = (Number(s.fga)||0) + (Number(s.fg3a)||0);
                                const fgm = (Number(s.fgm||0) + Number(s.fg3m||0));
                                const eFG = fga > 0 ? (((fgm + 0.5 * (Number(s.fg3m)||0)) / fga) * 100).toFixed(1) : "0.0";
                                const val40 = s.sec > 0 ? (mobileApp.utils.calculateVal(s) / (s.sec / 60) * 40).toFixed(1) : "0.0";
                                const usg = (tFGA + 0.44 * tFTA + tTOV) > 0 ? (((fga + 0.44 * (Number(s.fta)||0) + (Number(s.tov)||0)) / (tFGA + 0.44 * tFTA + tTOV)) * 100).toFixed(1) : "0.0";
                                return `<tr style="height:45px; border-bottom:1px solid #222;">
                                    <td style="text-align:left; font-weight:bold;">#${p.number} ${p.name.split(' ')[0]}</td>
                                    <td>${eFG}%</td><td style="color:#3498db;">${val40}</td><td>${mobileApp.utils.getGSc(s)}</td><td style="color:gold;">${usg}%</td>
                                </tr>`;
                            }).join('')}
                        </table>
                    </div>
                </div>`;
        },

        // --- OTROS RENDERS ---
        renderTableXL(tab, team) {
            return `<div style="overflow-x:auto;"><table style="width:100%; font-size:0.55rem; text-align:center; min-width:800px;"><tr style="color:#888; border-bottom:1px solid #444;"><th>JUGADOR</th><th>MIN</th><th>PTS</th><th>PERFIL</th><th>T2</th><th>T3</th><th>TL</th><th>REB</th><th>AST</th><th>ROB</th><th>TAP</th><th>PER</th><th>VAL</th><th>+/-</th></tr>
            ${team.players.map(p => {
                const s = tab === 'current' ? (p.stats || {sec:0}) : mobileApp.actions.getSeasonTotals(p.id, team);
                const pts2=Number(s.fgm||0)*2, pts3=Number(s.fg3m||0)*3, ptsF=Number(s.ftm||0), pts=pts2+pts3+ptsF;
                const p2=pts>0?(pts2/pts*100):0, p3=pts>0?(pts3/pts*100):0, pf=pts>0?(ptsF/pts*100):0;
                return `<tr style="border-bottom:1px solid #222; height:45px;"><td style="text-align:left; font-weight:bold; color:#3498db;">#${p.number} ${p.name.split(' ')[0]}</td><td>${mobileApp.utils.formatTime(s.sec)}</td><td style="font-weight:bold;">${pts}</td><td><div style="display:flex; height:6px; border-radius:3px; overflow:hidden; background:#222; width:50px; margin:0 auto;"><div style="width:${p2}%; background:#3498db;"></div><div style="width:${p3}%; background:#f1c40f;"></div><div style="width:${pf}%; background:#95a5a6;"></div></div></td><td>${s.fgm||0}/${s.fga||0}</td><td>${s.fg3m||0}/${s.fg3a||0}</td><td>${s.ftm||0}/${s.fta||0}</td><td>${(Number(s.dreb)||0)+(Number(s.oreb)||0)}</td><td>${s.ast||0}</td><td>${s.stl||0}</td><td>${s.blk||0}</td><td>${s.tov||0}</td><td style="color:#2ecc71; font-weight:bold;">${mobileApp.utils.calculateVal(s)}</td><td>${s.pm||0}</td></tr>`;
            }).join('')}</table></div>`;
        },

        getSeasonTotals(pId, team) {
            let totals = { pj:0, fgm:0, fga:0, fg3m:0, fg3a:0, ftm:0, fta:0, dreb:0, oreb:0, ast:0, stl:0, blk:0, tov:0, pf:0, pm:0, sec:0, pts:0, val:0, reb:0, frec:0 };
            (team.matches || []).forEach(m => {
                const pM = m.playerStats.find(x => x.id === pId);
                if(pM && pM.stats) { totals.pj++; Object.keys(pM.stats).forEach(k => totals[k] = (Number(totals[k])||0) + (Number(pM.stats[k])||0)); totals.pts += (Number(pM.stats.fgm||0)*2 + Number(pM.stats.fg3m||0)*3 + Number(pM.stats.ftm||0)); totals.val += mobileApp.utils.calculateVal(pM.stats); }
            }); return totals;
        },

        exportJSON() { const data = localStorage.getItem('sixthman_teams'); const blob = new Blob([data], {type:'application/json'}); const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = 'Sixthman_Backup.json'; a.click(); },
        importJSON(ev) { const file = ev.target.files[0]; const reader = new FileReader(); reader.onload = (e) => { localStorage.setItem('sixthman_teams', e.target.result); window.location.reload(); }; reader.readAsText(file); },
        record(type) {
            const pId = window.gameState.currentSelection.player; if (!pId) return alert("Selecciona jugador.");
            const p = window.gameState.tempMatchTeam.players.find(x => x.id === pId);
            if(!p.stats) p.stats = {fgm:0,fga:0,fg3m:0,fg3a:0,ftm:0,fta:0,ast:0,tov:0,pf:0,pm:0,dreb:0,oreb:0,stl:0,blk:0,frec:0,sec:0};
            let pts = 0; if(type==='fgm'){p.stats.fgm++;p.stats.fga++;pts=2;} else if(type==='fg3m'){p.stats.fg3m++;p.stats.fg3a++;pts=3;} else if(type==='ftm'){p.stats.ftm++;p.stats.fta++;pts=1;} else if(type==='miss2'){p.stats.fga++;} else if(type==='miss3'){p.stats.fg3a++;} else if(type==='missft'){p.stats.fta++;} else { p.stats[type]++; }
            if(pts > 0) { window.gameState.tempMatchTeam.players.filter(x => x.onCourt).forEach(pl => { pl.stats.pm = (pl.stats.pm || 0) + pts; const el = document.getElementById(`p-pm-${pl.id}`); if(el) el.textContent = (pl.stats.pm >= 0 ? '+' : '') + pl.stats.pm; }); document.getElementById('nos-live-val').textContent = mobileApp.actions.getTeamScore(); }
        },
        addOpponent(pts) { window.gameState.opponent.score += pts; window.gameState.tempMatchTeam.players.filter(p => p.onCourt).forEach(p => { p.stats.pm = (p.stats.pm || 0) - pts; const el = document.getElementById(`p-pm-${p.id}`); if(el) el.textContent = (p.stats.pm >= 0 ? '+' : '') + p.stats.pm; }); document.getElementById('opp-live-val').textContent = window.gameState.opponent.score; },
        toggleMatchTimer() { const s = window.gameState; if (s.timer.active) { clearInterval(s.timer.interval); s.timer.active = false; } else { if (s.tempMatchTeam.players.filter(p => p.onCourt).length !== 5) return alert("Pon 5 en pista."); s.timer.active = true; s.timer.interval = setInterval(() => { s.tempMatchTeam.players.forEach(p => { if (p.onCourt) { p.stats.sec = (p.stats.sec || 0) + 1; const el = document.getElementById(`clk-val-${p.id}`); if (el) el.textContent = mobileApp.utils.formatTime(p.stats.sec); } }); }, 1000); } mobileApp.showView('tracker'); },
        getTeamScore() { return (window.gameState.tempMatchTeam.players||[]).reduce((a,p)=>a+(Number(p.stats?.fgm||0)*2+Number(p.stats?.fg3m||0)*3+Number(p.stats?.ftm||0)),0); },
        wizardSelectTeam(n) { const t=SM_DB.getTeams().find(x=>x.name===n); window.gameState.tempMatchTeam=JSON.parse(JSON.stringify(t)); window.gameState.tempMatchTeam.players.forEach(p=>{p.stats={fgm:0,fga:0,fg3m:0,fg3a:0,ftm:0,fta:0,ast:0,tov:0,pf:0,pm:0,dreb:0,oreb:0,stl:0,blk:0,frec:0,sec:0};p.isCalled=false;p.onCourt=false;}); window.gameState.opponent={score:0,name:"RIVAL"}; window.gameState.isMatchActive=true; mobileApp.showView('setup_players'); },
        wizardFinalize() { const r = document.getElementById('wiz-rival-in-val'); window.gameState.opponent.name = (r && r.value) ? r.value.toUpperCase() : "RIVAL"; mobileApp.showView('tracker'); },
        toggleCall(id) { const p=window.gameState.tempMatchTeam.players.find(x=>x.id===id); p.isCalled=!p.isCalled; mobileApp.showView('setup_players'); },
        toggleCourt(id) { const p=window.gameState.tempMatchTeam.players.find(x=>x.id===id); if(!p.onCourt && window.gameState.tempMatchTeam.players.filter(x=>x.onCourt).length>=5) return; p.onCourt=!p.onCourt; mobileApp.showView('tracker'); },
        selectPlayer(id) { window.gameState.currentSelection.player=id; mobileApp.showView('tracker'); },
        manualTimeEdit(pId) { const p=window.gameState.tempMatchTeam.players.find(x=>x.id===pId); const v=prompt("Tiempo:", mobileApp.utils.formatTime(p.stats.sec)); if(v){p.stats.sec=mobileApp.utils.timeToSec(v); mobileApp.showView('tracker');} },
        deleteTeam(n) { if(confirm(`¿Borrar ${n}?`)){ let ts=SM_DB.getTeams().filter(x=>x.name!==n); localStorage.setItem('sixthman_teams',JSON.stringify(ts)); mobileApp.showView('scout'); }},
        closeActa() { if(!confirm("¿Guardar?")) return; if(window.gameState.timer.active) mobileApp.actions.toggleMatchTimer(); const t = window.gameState.tempMatchTeam; const target = SM_DB.getTeams().find(x => x.name === t.name); target.matches.push({ date: new Date().toLocaleDateString(), rival: window.gameState.opponent.name, score: `${this.getTeamScore()}-${window.gameState.opponent.score}`, playerStats: JSON.parse(JSON.stringify(t.players)) }); SM_DB.saveTeam(target); window.location.reload(); }
    },

    // --- RENDERS FINALES ---
    renderStats(c) {
        const team = SM_DB.sync(); const tab = this.state.statTab;
        if(!team) return c.innerHTML = '<div class="glass-panel">Selecciona equipo.</div>';
        c.innerHTML = `
            <div class="glass-panel" style="display:flex; gap:5px; margin-bottom:10px; background:#000; padding:5px; border-radius:10px;">
                <button onclick="mobileApp.state.statTab='current'; mobileApp.showView('season')" class="btn-pro" style="flex:1; background:${tab==='current'?'#3498db':'transparent'}">HOY</button>
                <button onclick="mobileApp.state.statTab='season'; mobileApp.showView('season')" class="btn-pro" style="flex:1; background:${tab==='season'?'#3498db':'transparent'}">TOTAL</button>
                <button onclick="mobileApp.state.statTab='history'; mobileApp.showView('season')" class="btn-pro" style="flex:1; background:${tab==='history'?'#3498db':'transparent'}">JORNADAS</button>
            </div>
            <div id="st-render">${tab==='history' ? this.renderHistory(team) : this.actions.renderTableXL(tab, team)}</div>`;
    },

    renderAdvanced(c) { this.actions.renderAdvanced(c); },

    renderHub(c) {
        const team = SM_DB.sync(); if (!team || !team.matches || team.matches.length === 0) return c.innerHTML = '<div class="glass-panel" style="text-align:center; padding:40px;"><h3>🧠 Hub Táctico</h3><p>Registra un partido.</p></div>';
        const analysis = team.players.map(p => ({ ...p, totals: this.actions.getSeasonTotals(p.id, team) }));
        c.innerHTML = `<div class="glass-panel" style="margin-bottom:15px;"><h4 style="color:#3498db; text-align:center; margin-bottom:15px;">TENDENCIA</h4>${this.renderTrendSVG(team)}</div><div class="glass-panel" style="margin-bottom:15px;"><h4 style="color:#f1c40f; margin-bottom:10px;">🛡️ IMPACTO +/-</h4>${analysis.sort((a,b) => (b.totals.pm/Math.max(b.totals.pj,1)) - (a.totals.pm/Math.max(a.totals.pj,1))).slice(0,5).map(p => `<div style="display:flex; justify-content:space-between; padding:8px 0; border-bottom:1px solid #333;"><span>#${p.number} ${p.name}</span><span style="color:${p.totals.pm >= 0 ? '#2ecc71':'#e74c3c'}; font-weight:bold;">${(p.totals.pm/Math.max(p.totals.pj,1)).toFixed(1)}</span></div>`).join('')}</div>`;
    },

    renderHistory(team) { return team.matches.length === 0 ? '<p style="text-align:center; padding:30px;">Sin historial.</p>' : team.matches.map(m => `<div class="glass-panel" style="margin-bottom:10px; border-left:5px solid ${parseInt(m.score.split('-')[0]) > parseInt(m.score.split('-')[1])?'#2ecc71':'#e74c3c'}; background:#111; display:flex; justify-content:space-between; align-items:center;"><div><small>${m.date}</small><h4>vs ${m.rival}</h4></div><div><strong>${m.score}</strong></div></div>`).reverse().join(''); },
    renderTrendSVG(team) { const matches = team.matches.slice(-10); const scores = matches.map(m => parseInt(m.score.split('-')[0])); const pts = scores.map((s, i) => `${(i / Math.max(scores.length - 1, 1)) * 260 + 20},${80 - (s / Math.max(...scores, 80) * 70) - 10}`).join(' '); return `<svg viewBox="0 0 300 80" style="width:100%; overflow:visible;"><polyline points="${pts}" fill="none" stroke="#3498db" stroke-width="3" />${scores.map((s, i) => `<circle cx="${(i / Math.max(scores.length - 1, 1)) * 260 + 20}" cy="${80 - (s / Math.max(...scores, 80) * 70) - 10}" r="3" fill="#3498db" />`).join('')}</svg>`; },
    renderWizardPlayers(c) { c.innerHTML = `<h3>📋 Convocatoria</h3>${window.gameState.tempMatchTeam.players.map(p=>`<div onclick="mobileApp.actions.toggleCall('${p.id}')" class="glass-panel" style="border:1px solid ${p.isCalled?'#2ecc71':'#444'}; display:flex; justify-content:space-between;"><span>#${p.number} ${p.name}</span> <span>${p.isCalled?'✅':'⬜'}</span></div>`).join('')}<button onclick="mobileApp.showView('setup_details')" class="btn-pro success" style="margin-top:15px;">SIGUIENTE</button>`; },
    renderWizardDetails(c) { c.innerHTML = `<h3>📅 Rival</h3><input type="text" id="wiz-rival-in-val" class="input-pro" placeholder="Nombre Rival" style="text-align:center;"><button onclick="mobileApp.actions.wizardFinalize()" class="btn-pro success">EMPEZAR</button>`; },
    renderWizardTime(c) { const team = window.gameState.tempMatchTeam; c.innerHTML = `<h3>⏱️ Revisión Tiempos</h3>${team.players.filter(p=>p.isCalled).map(p=>`<div class="glass-panel" style="display:flex; justify-content:space-between; align-items:center; background:#111;"><strong>#${p.number} ${p.name}</strong><input type="text" id="time-${p.id}" class="input-pro" style="width:90px; margin:0; text-align:center;" value="${mobileApp.utils.formatTime(p.stats.sec)}"></div>`).join('')}<button onclick="mobileApp.actions.closeActa()" class="btn-pro success" style="margin-top:15px; height:55px;">GUARDAR</button>`; }
};

window.addEventListener('load', () => mobileApp.init());