import { supabase } from './supabaseClient'

// --- APP STATE ---
let skills = [];
let regCur = 1;
let currentUser = null;

// --- NAVIGATION ---
window.goPage = (p) => {
  document.querySelectorAll('.page').forEach(el => el.classList.remove('active'));
  const page = document.getElementById('pg-' + p);
  if (page) page.classList.add('active');
  if (p === 'dashboard') window.showView('home');
  window.scrollTo(0, 0);
}

window.showView = (v) => {
  document.querySelectorAll('.view').forEach(el => el.classList.remove('active'));
  const view = document.getElementById('view-' + v);
  if (view) view.classList.add('active');
}

window.navTo = (v, el) => {
  document.querySelectorAll('.ni').forEach(n => n.classList.remove('active', 'rec-active'));
  el.classList.add(v === 'recruiter' ? 'rec-active' : 'active');
  window.showView(v);
  window.scrollTo(0, 0);
}

window.selRC = (el) => {
  el.closest('.role-grid4').querySelectorAll('.rc').forEach(r => r.classList.remove('sel'));
  el.classList.add('sel');
}

window.regStep = (n) => {
  document.getElementById('reg' + regCur).style.display = 'none';
  regCur = n;
  document.getElementById('reg' + n).style.display = 'block';
  document.getElementById('prog').style.width = (n * 25) + '%';
  for (let i = 1; i <= 4; i++) {
    const sn = document.getElementById('sn' + i);
    const st = document.getElementById('st' + i);
    if (i < n) { 
      sn.className = 'sn sn-done'; sn.textContent = '✓'; 
      if (st) st.classList.remove('muted'); 
    }
    else if (i === n) { 
      sn.className = 'sn sn-act'; sn.textContent = i; 
      if (st) st.classList.remove('muted'); 
    }
    else { 
      sn.className = 'sn sn-todo'; sn.textContent = i; 
      if (st) st.classList.add('muted'); 
    }
  }
}

// --- AUTH LOGIC ---

window.signUp = async () => {
    const email = document.getElementById('signup-email').value;
    const password = document.getElementById('pw').value;
    const firstName = document.getElementById('signup-firstname').value;
    const lastName = document.getElementById('signup-lastname').value;
    const role = document.querySelector('#reg2 .rc.sel .rc-title').textContent;
    const institution = document.getElementById('signup-institution').value;
    const fieldOfStudy = document.getElementById('signup-field').value;
    const githubUrl = document.getElementById('signup-github').value;

    if (!supabase) {
        alert("Supabase is not configured. Please check your credentials.");
        return;
    }

    const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
            data: { first_name: firstName, last_name: lastName }
        }
    });

    if (error) {
        alert(error.message);
        return;
    }

    const passportId = `STP-2024-${Math.random().toString(36).substring(2, 8).toUpperCase()}`;
    
    const { error: profileError } = await supabase.from('profiles').insert([{
        id: data.user.id,
        first_name: firstName,
        last_name: lastName,
        role: role,
        institution: institution,
        field_of_study: fieldOfStudy,
        github_url: githubUrl,
        passport_id: passportId
    }]);

    if (profileError) {
        console.error("Profile error:", profileError);
    }

    // Save skills
    if (skills.length > 0) {
        const skillsToInsert = skills.map(s => ({
            user_id: data.user.id,
            name: s,
            level: 'Intermediate'
        }));
        await supabase.from('skills').insert(skillsToInsert);
    }

    // Update UI for success step
    document.getElementById('succ-name').textContent = `${firstName} ${lastName}`;
    document.getElementById('succ-role').textContent = `${role} · ${fieldOfStudy}`;
    document.getElementById('succ-av').textContent = (firstName[0] + lastName[0]).toUpperCase();
    
    window.regStep(4);
}

window.signIn = async () => {
    const email = document.getElementById('login-email').value;
    const password = document.getElementById('login-password').value;

    if (!supabase) {
        alert("Supabase is not configured. Please check your credentials.");
        return;
    }

    const { data, error } = await supabase.auth.signInWithPassword({ email, password });

    if (error) {
        alert(error.message);
    } else {
        currentUser = data.user;
        await loadDashboardData();
        // Trigger initial data load for other views
        loadRecruiterData();
        loadAIData();
        window.goPage('dashboard');
    }
}

window.signOut = async () => {
    await supabase.auth.signOut();
    window.goPage('login');
}

// --- DATA LOADING ---

async function loadDashboardData() {
    if (!currentUser) return;

    const { data: profile } = await supabase.from('profiles').select('*').eq('id', currentUser.id).single();
    if (profile) {
        const fullNm = `${profile.first_name || ''} ${profile.last_name || ''}`;
        const initials = ((profile.first_name?.[0] || '') + (profile.last_name?.[0] || '')).toUpperCase();
        
        document.querySelectorAll('#ph-name, #sb-un').forEach(el => el.textContent = fullNm);
        document.querySelectorAll('#ph-av, #sb-av').forEach(el => el.textContent = initials);
        document.querySelectorAll('#ph-role, #sb-ur').forEach(el => el.textContent = `${profile.role} · ${profile.institution}`);
        document.getElementById('welcome-msg').textContent = `Welcome back, ${profile.first_name} — passport ${profile.trust_score}% complete`;
        document.getElementById('ph-passport-id').textContent = `Skill Passport · ${profile.passport_id}`;
        document.getElementById('pid-val').textContent = profile.passport_id;
        document.getElementById('stat-trust').textContent = profile.trust_score;
        document.getElementById('ph-trust-val').textContent = `${profile.trust_score}/100`;
        document.getElementById('ph-trust-fill').style.width = `${profile.trust_score}%`;
    }

    const { data: userSkills } = await supabase.from('skills').select('*').eq('user_id', currentUser.id);
    if (userSkills) {
        document.getElementById('stat-skills').textContent = userSkills.length;
        document.getElementById('skill-count').textContent = userSkills.length;
        renderSkillsList(userSkills);
    }

    const { data: userCerts } = await supabase.from('certifications').select('*').eq('user_id', currentUser.id);
    if (userCerts) {
        document.getElementById('stat-certs').textContent = userCerts.length;
        document.getElementById('cert-count').textContent = userCerts.length;
        renderCertsList(userCerts, 'certs-list');
    }

    // Also populate Public View for the same user
    populatePublicView(profile, userSkills, userCerts);
}

function renderCertsList(certs, elementId) {
    const container = document.getElementById(elementId);
    if (!container) return;
    container.innerHTML = certs.map(c => `
        <div class="cr">
            <div class="ci" style="background:#eef3ff"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#2563eb" stroke-width="2"><circle cx="12" cy="8" r="6"/><path d="M15.477 12.89L17 22l-5-3-5 3 1.523-9.11"/></svg></div>
            <div>
                <div class="cn">${c.name}</div>
                <div class="cis">${c.issuer}</div>
                <div class="cd">${new Date(c.issue_date).toLocaleDateString()}</div>
            </div>
            <div style="margin-left:auto"><div class="${c.is_verified ? 'bv' : 'bp'}">${c.is_verified ? 'Verified' : 'Pending'}</div></div>
        </div>
    `).join('');
}

function populatePublicView(profile, skills, certs) {
    if (!profile) return;
    const fullNm = `${profile.first_name || ''} ${profile.last_name || ''}`;
    const initials = ((profile.first_name?.[0] || '') + (profile.last_name?.[0] || '')).toUpperCase();

    document.getElementById('pub-name').textContent = fullNm;
    document.getElementById('pub-av').textContent = initials;
    document.getElementById('pub-role').textContent = `${profile.role} · ${profile.institution}`;
    document.getElementById('pub-passport-sub').textContent = `Shareable verified profile · ${profile.passport_id}`;
    document.getElementById('pub-pid-val').textContent = profile.passport_id;
    document.getElementById('pub-trust-val').textContent = `${profile.trust_score}/100`;
    document.getElementById('pub-trust-fill').style.width = `${profile.trust_score}%`;
    document.getElementById('pub-skill-count').textContent = `${skills.length} skills`;

    renderSkillsList(skills, 'pub-skills-list');
    renderCertsList(certs, 'pub-certs-list');
}

async function loadRecruiterData() {
    if (!supabase) return;
    const { data: allProfiles, count } = await supabase.from('profiles').select('*', { count: 'exact' });
    if (allProfiles) {
        document.getElementById('rec-stat-total').textContent = count;
        const container = document.getElementById('cand-list');
        if (!container) return;
        container.innerHTML = allProfiles.map(p => `
            <tr>
                <td>
                    <div class="c-info">
                        <div class="c-av" style="background:#eef3ff;color:#2563eb;">${(p.first_name?.[0] || '') + (p.last_name?.[0] || '')}</div>
                        <div>
                            <div class="c-nm">${p.first_name} ${p.last_name}</div>
                            <div class="c-sc" style="font-size:10px;color:#888;">${p.institution} · ${p.role}</div>
                        </div>
                    </div>
                </td>
                <td><div style="font-size:12px;color:#666;">Entry Level</div></td>
                <td>
                    <div style="display:flex;align-items:center;gap:6px;">
                        <span style="font-size:12px;font-weight:500;">${p.trust_score}</span>
                        <div style="flex:1;height:4px;background:#eee;border-radius:2px;min-width:40px;"><div style="width:${p.trust_score}%;height:100%;background:#2563eb;border-radius:2px;"></div></div>
                    </div>
                </td>
                <td><div class="bv">Verified</div></td>
                <td><button class="ni active" style="font-size:10px;padding:4px 8px;border:none;">View</button></td>
            </tr>
        `).join('');
    }
}

window.verifyPassport = async () => {
    const pid = document.getElementById('verify-pid-input').value.trim();
    if (!pid || !supabase) return;

    const { data, error } = await supabase.from('profiles').select('*').eq('passport_id', pid).single();
    const resEl = document.getElementById('verify-res');
    resEl.style.display = 'block';

    if (error || !data) {
        resEl.innerHTML = `<div class="vres" style="background:#fef2f2;border-color:#f87171;color:#b91c1c;">Passport not found or invalid ID.</div>`;
    } else {
        resEl.innerHTML = `
            <div class="vres">
                <div style="display:flex;align-items:center;gap:10px;margin-bottom:12px;">
                    <div style="width:24px;height:24px;background:#16a34a;border-radius:50%;display:flex;align-items:center;justify-content:center;"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="3"><path d="M20 6L9 17l-5-5"/></svg></div>
                    <div>
                        <div style="font-size:14px;font-weight:600;color:#0a0a0a;">${data.first_name} ${data.last_name} — VERIFIED</div>
                        <div style="font-size:11px;color:#666;">${data.passport_id} · Trust Score ${data.trust_score}</div>
                    </div>
                </div>
                <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">
                    <button class="ni active" style="font-size:11px;padding:8px;border:none;">Full Report</button>
                    <button class="ni" style="font-size:11px;padding:8px;border:1px solid #ddd;color:#333;">Endorse</button>
                </div>
            </div>
        `;
    }
}

function loadAIData() {
    document.getElementById('ai-trust-score').textContent = currentUser?.user_metadata?.trust_score || 72;
    
    const recs = [
        { title: "Learn Next.js to boost React skills", sub: "Next.js is in 78% of React job listings.", tag: "Skill gap" },
        { title: "Get AWS Developer Associate cert", sub: "Logical next step after Cloud Practitioner.", tag: "Certification" }
    ];

    document.getElementById('ai-recs-list').innerHTML = recs.map((r, i) => `
        <div class="act" style="border-bottom:none;margin-bottom:10px;">
            <div class="a-dot" style="background:#2563eb;margin-top:6px;"></div>
            <div>
                <div class="a-txt" style="font-weight:500;">${r.title}</div>
                <div class="a-txt" style="font-size:11px;color:#888;">${r.sub}</div>
                <span class="bv" style="font-size:9px;margin-top:5px;display:inline-block;">${r.tag}</span>
            </div>
        </div>
    `).join('');

    const marketMatch = [
        { role: "Full Stack Developer", match: "91%" },
        { role: "Frontend Engineer", match: "87%" }
    ];

    document.getElementById('market-match-list').innerHTML = marketMatch.map(m => `
        <div style="display:flex;justify-content:space-between;align-items:center;padding:8px 0;border-bottom:1px solid #f0ede8;">
            <div style="font-size:12px;font-weight:500;">${m.role}</div>
            <div style="font-size:12px;color:#16a34a;font-weight:700;">${m.match}</div>
        </div>
    `).join('');
}

function renderSkillsList(skills, elementId = 'skills-list') {
    const container = document.getElementById(elementId);
    if (!container) return;
    container.innerHTML = skills.map(s => `
        <div class="skr">
            <div class="sk-dot" style="background:#2563eb;"></div>
            <div class="sk-nm">${s.name}</div>
            <div class="sk-lv">${s.level}</div>
            <div class="sk-bw"><div class="sk-bf" style="width:70%;background:#2563eb;"></div></div>
            <div class="${s.is_verified ? 'bv' : 'bp'}">${s.is_verified ? 'Verified' : 'Pending'}</div>
        </div>
    `).join('');
}

// --- UTILS ---

window.chkPw = (v) => {
  let s = 0;
  if(v.length >= 8) s++; if(/[A-Z]/.test(v)) s++; if(/[0-9]/.test(v)) s++; if(/[^A-Za-z0-9]/.test(v)) s++;
  const c = ['', '#ef4444', '#f97316', '#eab308', '#16a34a'];
  const lb = ['', 'Weak', 'Fair', 'Good', 'Strong'];
  for(let i = 1; i <= 4; i++) {
      const el = document.getElementById('ps' + i);
      if (el) el.style.background = i <= s ? c[s] : '#e5e5e5';
  }
  const lbl = document.getElementById('pslbl');
  if (lbl) {
      lbl.textContent = v ? lb[s] : 'Enter a password';
      lbl.style.color = v ? c[s] : '#888';
  }
}

window.addSk = (e) => {
  if(e.key === 'Enter'){
    const v = e.target.value.trim();
    if(v && !skills.includes(v)){ skills.push(v); renderTags(); }
    e.target.value = '';
  }
}

window.addSug = (el) => {
  const v = el.textContent.trim();
  if(!skills.includes(v)){ skills.push(v); renderTags(); }
  el.style.display = 'none';
}

window.remSk = (i) => { skills.splice(i, 1); renderTags(); }

function renderTags() {
  const el = document.getElementById('stags');
  if (el) el.innerHTML = skills.map((s, i) => `<span class="stag">${s}<span onclick="remSk(${i})">×</span></span>`).join('');
}

// Check auth status on load
if (supabase) {
  supabase.auth.onAuthStateChange((event, session) => {
    if (session) {
      currentUser = session.user;
      loadDashboardData();
      window.goPage('dashboard');
    } else {
      window.goPage('login');
    }
  });
} else {
    // If no supabase, at least make sure we are on login page
    window.goPage('login');
}
