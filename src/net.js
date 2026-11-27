// Partida online entre dos jugadores sin servidor: WebRTC punto a punto con señalización manual (códigos de invitación).
// El anfitrión crea la invitación; el invitado responde con otro código. Después solo viajan las acciones (JSON).
const ICE = [{ urls: 'stun:stun.l.google.com:19302' }, { urls: 'stun:stun1.l.google.com:19302' }, { urls: 'stun:global.stun.twilio.com:3478' }];
const enc = (o) => btoa(unescape(encodeURIComponent(JSON.stringify(o))));
const dec = (s) => JSON.parse(decodeURIComponent(escape(atob(s.replace(/\s+/g, '')))));
export const supported = () => typeof RTCPeerConnection !== 'undefined';

export class Link {
  constructor() { this.pc = new RTCPeerConnection({ iceServers: ICE }); this.dc = null; this.onmsg = () => {}; this.onstate = () => {}; this.open = false;
    this.pc.onconnectionstatechange = () => { const s = this.pc.connectionState; if (s === 'failed' || s === 'disconnected' || s === 'closed') { this.open = false; } this.onstate(s); };
    this.pc.ondatachannel = (e) => this._chan(e.channel); }
  _chan(ch) { this.dc = ch; ch.onopen = () => { this.open = true; this.onstate('open'); }; ch.onclose = () => { this.open = false; this.onstate('closed'); }; ch.onmessage = (e) => { try { this.onmsg(JSON.parse(e.data)); } catch (x) {} }; }
  _gathered() { return new Promise((res) => { if (this.pc.iceGatheringState === 'complete') return res(); const f = () => { if (this.pc.iceGatheringState === 'complete') { this.pc.removeEventListener('icegatheringstatechange', f); res(); } }; this.pc.addEventListener('icegatheringstatechange', f); setTimeout(res, 6000); }); }
  async createOffer() { this._chan(this.pc.createDataChannel('wotr', { ordered: true })); await this.pc.setLocalDescription(await this.pc.createOffer()); await this._gathered(); return enc(this.pc.localDescription); }
  async acceptOffer(code) { await this.pc.setRemoteDescription(dec(code)); await this.pc.setLocalDescription(await this.pc.createAnswer()); await this._gathered(); return enc(this.pc.localDescription); }
  async acceptAnswer(code) { await this.pc.setRemoteDescription(dec(code)); }
  send(o) { if (this.open) this.dc.send(JSON.stringify(o)); }
  close() { try { this.dc?.close(); this.pc.close(); } catch (e) {} }
}
