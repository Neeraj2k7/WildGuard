import { Link, useNavigate } from 'react-router-dom'
import { Shield, Radio, CheckCircle, AlertTriangle, Users, Zap, Leaf, Eye, Mic, ArrowRight } from 'lucide-react'

export default function LandingPage() {
  const navigate = useNavigate()

  return (
    <div className="min-h-screen bg-[#f5f7f3]">
      {/* NAV */}
      <nav className="bg-white border-b border-gray-100 sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-9 h-9 bg-[#006e0c] rounded-xl flex items-center justify-center">
              <Leaf className="w-5 h-5 text-white" />
            </div>
            <span className="text-xl font-bold text-[#17251a]">WildGuard</span>
          </div>
          <div className="hidden md:flex items-center gap-8 text-sm font-medium text-gray-600">
            <a href="#how-it-works" className="hover:text-[#006e0c] transition-colors">How It Works</a>
            <a href="#features" className="hover:text-[#006e0c] transition-colors">Features</a>
            <a href="#about" className="hover:text-[#006e0c] transition-colors">About</a>
          </div>
          <div className="flex items-center gap-3">
            <Link to="/login" className="text-sm font-medium text-gray-600 hover:text-[#006e0c] transition-colors px-4 py-2">Login</Link>
            <Link to="/login" className="btn-primary text-sm py-2">Get Started <ArrowRight className="w-4 h-4" /></Link>
          </div>
        </div>
      </nav>

      {/* HERO */}
      <section className="max-w-7xl mx-auto px-6 pt-20 pb-16 flex flex-col md:flex-row items-center gap-16">
        <div className="flex-1">
          <div className="inline-flex items-center gap-2 bg-[#e8f3e8] text-[#006e0c] text-xs font-semibold px-3 py-1.5 rounded-full mb-6">
            <Zap className="w-3.5 h-3.5" /> Powered by Detectif.ai
          </div>
          <h1 className="text-5xl font-extrabold text-[#17251a] leading-tight mb-6">
            AI-Powered Voice<br />Verification for<br />
            <span className="text-[#006e0c]">Wildlife Conservation</span>
          </h1>
          <p className="text-lg text-gray-600 mb-8 max-w-lg">
            WildGuard helps forest departments verify the authenticity of voice-based incident reports from field rangers — protecting wildlife through trustworthy intelligence.
          </p>
          <div className="flex flex-wrap gap-4">
            <button onClick={() => navigate('/login')} className="btn-primary px-7 py-3 text-base">
              Control Room Login <ArrowRight className="w-5 h-5" />
            </button>
            <button onClick={() => navigate('/login')} className="btn-secondary px-7 py-3 text-base">
              Ranger Portal
            </button>
          </div>
          <div className="flex items-center gap-6 mt-10 text-sm text-gray-500">
            <div className="flex items-center gap-2"><CheckCircle className="w-4 h-4 text-[#006e0c]" /> Voice Identity Check</div>
            <div className="flex items-center gap-2"><CheckCircle className="w-4 h-4 text-[#006e0c]" /> Deepfake Detection</div>
            <div className="flex items-center gap-2"><CheckCircle className="w-4 h-4 text-[#006e0c]" /> Offline Support</div>
          </div>
        </div>
        <div className="flex-1 flex justify-center">
          <div className="relative w-full max-w-sm">
            <div className="bg-white rounded-3xl shadow-xl p-6 border border-gray-100">
              <div className="flex items-center gap-3 mb-6">
                <div className="w-10 h-10 bg-[#e8f3e8] rounded-full flex items-center justify-center">
                  <Radio className="w-5 h-5 text-[#006e0c]" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-[#17251a]">Incident Report Received</p>
                  <p className="text-xs text-gray-400">RPT-2026-001 · Zone A North</p>
                </div>
                <span className="ml-auto badge-red">Critical</span>
              </div>
              <div className="space-y-4">
                <div className="bg-[#f5f7f3] rounded-xl p-4">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Eidos – Speaker ID</span>
                    <span className="badge-green">Match</span>
                  </div>
                  <div className="w-full bg-gray-200 rounded-full h-2">
                    <div className="bg-[#006e0c] h-2 rounded-full" style={{ width: '94%' }} />
                  </div>
                  <p className="text-xs text-gray-400 mt-1">Similarity score: 0.94</p>
                </div>
                <div className="bg-[#f5f7f3] rounded-xl p-4">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Aletheia – AI Detection</span>
                    <span className="badge-green">Real</span>
                  </div>
                  <div className="w-full bg-gray-200 rounded-full h-2">
                    <div className="bg-[#2e8b45] h-2 rounded-full" style={{ width: '97%' }} />
                  </div>
                  <p className="text-xs text-gray-400 mt-1">Authenticity score: 0.97</p>
                </div>
                <div className="flex items-center gap-2 bg-[#e8f3e8] rounded-xl px-4 py-3">
                  <CheckCircle className="w-5 h-5 text-[#006e0c]" />
                  <span className="text-sm font-semibold text-[#006e0c]">Voice Authenticity: Checks Passed</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* HOW IT WORKS */}
      <section id="how-it-works" className="bg-white py-20">
        <div className="max-w-7xl mx-auto px-6">
          <div className="text-center mb-14">
            <h2 className="text-3xl font-bold text-[#17251a] mb-3">How WildGuard Works</h2>
            <p className="text-gray-500 max-w-xl mx-auto">From field report to verified intelligence — in seconds.</p>
          </div>
          <div className="grid md:grid-cols-4 gap-8">
            {[
              { icon: <Mic className="w-6 h-6" />, step: '01', title: 'Ranger Files Report', desc: 'Field ranger submits an audio incident report via walkie-talkie, browser recording, or file upload.' },
              { icon: <Radio className="w-6 h-6" />, step: '02', title: 'Audio Captured', desc: 'WildGuard backend receives and stores the audio recording along with incident metadata.' },
              { icon: <Shield className="w-6 h-6" />, step: '03', title: 'Dual AI Verification', desc: 'Eidos checks speaker identity. Aletheia detects synthetic speech. Both run independently.' },
              { icon: <Eye className="w-6 h-6" />, step: '04', title: 'Officer Reviews', desc: 'Control room officer reviews AI results and independently confirms or escalates the incident.' },
            ].map((item, i) => (
              <div key={i} className="text-center">
                <div className="w-14 h-14 bg-[#e8f3e8] rounded-2xl flex items-center justify-center mx-auto mb-4 text-[#006e0c]">
                  {item.icon}
                </div>
                <div className="text-xs font-bold text-[#006e0c] mb-2">{item.step}</div>
                <h3 className="text-base font-semibold text-[#17251a] mb-2">{item.title}</h3>
                <p className="text-sm text-gray-500">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* FEATURES */}
      <section id="features" className="py-20 max-w-7xl mx-auto px-6">
        <div className="text-center mb-14">
          <h2 className="text-3xl font-bold text-[#17251a] mb-3">Built for Forest Departments</h2>
          <p className="text-gray-500 max-w-xl mx-auto">Enterprise-grade voice verification designed for the field.</p>
        </div>
        <div className="grid md:grid-cols-3 gap-6">
          {[
            { icon: <Users className="w-6 h-6 text-[#006e0c]" />, title: 'Speaker Enrollment', desc: 'Register rangers and enroll their voice profiles using the Eidos API. Secure identity anchors for every field officer.' },
            { icon: <Shield className="w-6 h-6 text-[#006e0c]" />, title: 'Deepfake Detection', desc: "Aletheia's AI detects synthetic or AI-generated voice content, flagging manipulated recordings before they reach officers." },
            { icon: <AlertTriangle className="w-6 h-6 text-[#006e0c]" />, title: 'Risk Assessment', desc: 'Combined voice authenticity assessment with five outcome levels — from Checks Passed to High Concern.' },
            { icon: <Radio className="w-6 h-6 text-[#006e0c]" />, title: 'Multi-Input Audio', desc: 'Supports manual upload, browser recording, and a future radio integration module for real walkie-talkie feeds.' },
            { icon: <Zap className="w-6 h-6 text-[#006e0c]" />, title: 'Offline Support', desc: 'Rangers can file reports in areas with no connectivity. Reports sync automatically when the network returns.' },
            { icon: <CheckCircle className="w-6 h-6 text-[#006e0c]" />, title: 'Officer Controls', desc: 'Request callback, seek corroboration, mark under investigation, or confirm incidents — all with an audit trail.' },
          ].map((f, i) => (
            <div key={i} className="card hover:shadow-md transition-shadow">
              <div className="w-12 h-12 bg-[#e8f3e8] rounded-xl flex items-center justify-center mb-4">{f.icon}</div>
              <h3 className="text-base font-semibold text-[#17251a] mb-2">{f.title}</h3>
              <p className="text-sm text-gray-500">{f.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ABOUT */}
      <section id="about" className="bg-[#006e0c] py-20">
        <div className="max-w-4xl mx-auto px-6 text-center">
          <Leaf className="w-12 h-12 text-white/60 mx-auto mb-6" />
          <h2 className="text-3xl font-bold text-white mb-5">About WildGuard</h2>
          <p className="text-green-100 text-lg mb-6 max-w-2xl mx-auto">
            WildGuard is an AI-powered voice verification platform built for forest departments to validate the authenticity of ranger voice reports. Using Detectif.ai's Eidos and Aletheia models, it verifies speaker identity and detects synthetic speech — not whether incidents are real.
          </p>
          <p className="text-green-200 text-sm">
            Built for the Hackathon · Powered by Detectif.ai · Designed for Wildlife Conservation
          </p>
        </div>
      </section>

      {/* FOOTER */}
      <footer className="bg-[#17251a] text-gray-400 text-sm py-8">
        <div className="max-w-7xl mx-auto px-6 flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <Leaf className="w-5 h-5 text-[#006e0c]" />
            <span className="text-white font-semibold">WildGuard</span>
            <span className="ml-2">AI-Powered Voice Verification</span>
          </div>
          <div>© 2026 WildGuard. Built with Detectif.ai.</div>
        </div>
      </footer>
    </div>
  )
}
