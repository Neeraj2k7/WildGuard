"""
WildGuard – Radio Audio Capture Module
Architecture:
Walkie-talkie -> Radio Receiver -> Audio Interface -> Python Audio Capture -> WildGuard Backend

Supports:
  1. --list-devices            List connected audio input interfaces (radio receiver line-in / mic)
  2. --listen                  VOX (squelch-triggered) live radio capture from audio interface
  3. --ptt                     Push-to-Talk style capture from audio interface (Enter to start/stop)
  4. --transmit-file <path>    Inject a pre-recorded walkie-talkie WAV file into the pipeline
"""

import argparse
import io
import sys
import time
from pathlib import Path

import httpx
import numpy as np
import sounddevice as sd
import soundfile as sf

DEFAULT_BACKEND = "http://localhost:8000"
SAMPLE_RATE = 16000
CHANNELS = 1


def list_devices():
    print("\nAvailable Audio Input Interfaces (Radio Receiver / Line-In):")
    print("-" * 65)
    for idx, dev in enumerate(sd.query_devices()):
        if dev["max_input_channels"] > 0:
            print(f"  [{idx}] {dev['name']} (channels={dev['max_input_channels']}, rate={int(dev['default_samplerate'])}Hz)")
    print("-" * 65)


def transmit_to_backend(
    backend_url: str,
    audio_bytes: bytes,
    filename: str,
    ranger_id: str,
    incident_type: str,
    description: str,
    location: str,
    priority: str,
    channel: str,
    source: str,
):
    print(f"\n[RADIO -> BACKEND] Transmitting {len(audio_bytes)} bytes from {ranger_id} on {channel}...")
    with httpx.Client(timeout=60) as client:
        resp = client.post(
            f"{backend_url.rstrip('/')}/reports",
            data={
                "ranger_id": ranger_id,
                "incident_type": incident_type,
                "description": description,
                "location": location,
                "priority": priority,
                "source": source,
                "radio_channel": channel,
            },
            files={"audio": (filename, io.BytesIO(audio_bytes), "audio/wav")},
        )
    if resp.status_code != 200:
        print(f"[ERROR] Backend returned {resp.status_code}: {resp.text}")
        sys.exit(1)

    report = resp.json()
    eidos = report.get("eidosResult") or {}
    aletheia = report.get("aletheiaResult") or {}
    print(f"[OK] Report {report['id']} stored & auto-verified!")
    print(f"     Eidos (Speaker ID):   {eidos.get('decision', 'N/A')} (score={eidos.get('score', 0):.2f}) - {eidos.get('message', '')}")
    print(f"     Aletheia (Deepfake):  {aletheia.get('verdict', 'N/A')} (score={aletheia.get('score', 0):.2f}) - {aletheia.get('message', '')}")


def record_ptt(device: int | None) -> bytes:
    frames: list[np.ndarray] = []

    def callback(indata, frame_count, time_info, status):
        frames.append(indata.copy())

    input("Press ENTER to key walkie-talkie (start transmission)...")
    print("🔴 Transmitting... Press ENTER to release PTT.")
    with sd.InputStream(samplerate=SAMPLE_RATE, channels=CHANNELS, device=device, callback=callback):
        input()

    if not frames:
        raise RuntimeError("No audio captured.")
    audio = np.concatenate(frames, axis=0)
    buf = io.BytesIO()
    sf.write(buf, audio, SAMPLE_RATE, format="WAV", subtype="PCM_16")
    return buf.getvalue()


def listen_vox(args):
    print(f"[VOX] Listening on audio interface (device={args.device or 'default'}) threshold={args.threshold}...")
    print("Waiting for walkie-talkie carrier / voice activity. Press Ctrl+C to stop.")
    block_size = int(SAMPLE_RATE * 0.1)  # 100ms blocks
    recording = False
    frames: list[np.ndarray] = []
    silence_blocks = 0
    max_silence_blocks = int(args.silence_sec / 0.1)

    with sd.InputStream(samplerate=SAMPLE_RATE, channels=CHANNELS, device=args.device, blocksize=block_size) as stream:
        while True:
            data, _ = stream.read(block_size)
            rms = float(np.sqrt(np.mean(np.square(data))))
            if rms >= args.threshold:
                if not recording:
                    print("\n📡 Carrier detected — capturing walkie-talkie transmission...")
                    recording = True
                    frames = []
                frames.append(data.copy())
                silence_blocks = 0
            elif recording:
                frames.append(data.copy())
                silence_blocks += 1
                if silence_blocks >= max_silence_blocks:
                    print("⏹ Squelch closed — transmission complete.")
                    audio = np.concatenate(frames, axis=0)
                    buf = io.BytesIO()
                    sf.write(buf, audio, SAMPLE_RATE, format="WAV", subtype="PCM_16")
                    transmit_to_backend(
                        args.backend,
                        buf.getvalue(),
                        f"radio_{int(time.time())}.wav",
                        args.ranger,
                        args.incident_type,
                        args.description,
                        args.location,
                        args.priority,
                        args.channel,
                        "walkie_talkie",
                    )
                    recording = False
                    frames = []
                    silence_blocks = 0


def main():
    parser = argparse.ArgumentParser(description="WildGuard Walkie-Talkie Radio Capture")
    parser.add_argument("--list-devices", action="store_true", help="List audio input devices")
    parser.add_argument("--listen", action="store_true", help="Listen continuously using VOX squelch")
    parser.add_argument("--ptt", action="store_true", help="Push-to-Talk capture from audio interface")
    parser.add_argument("--transmit-file", type=str, help="Send an audio file through the radio pipeline")
    parser.add_argument("--device", type=int, default=None, help="Audio input device index")
    parser.add_argument("--backend", type=str, default=DEFAULT_BACKEND, help="WildGuard backend URL")
    parser.add_argument("--ranger", type=str, default="R001", help="Claimed Ranger ID")
    parser.add_argument("--incident-type", type=str, default="Poaching Attempt")
    parser.add_argument("--description", type=str, default="Walkie-talkie voice report received via VHF radio channel.")
    parser.add_argument("--location", type=str, default="Grid 24N – Northern Boundary")
    parser.add_argument("--priority", type=str, default="high", choices=["low", "medium", "high", "critical"])
    parser.add_argument("--channel", type=str, default="CH-04 (VHF 156.2 MHz)")
    parser.add_argument("--threshold", type=float, default=0.02, help="VOX RMS threshold")
    parser.add_argument("--silence-sec", type=float, default=1.5, help="Seconds of silence before closing transmission")
    args = parser.parse_args()

    if args.list_devices:
        list_devices()
    elif args.transmit_file:
        p = Path(args.transmit_file)
        if not p.exists():
            print(f"File not found: {p}")
            sys.exit(1)
        transmit_to_backend(
            args.backend,
            p.read_bytes(),
            p.name,
            args.ranger,
            args.incident_type,
            args.description,
            args.location,
            args.priority,
            args.channel,
            "walkie_talkie",
        )
    elif args.ptt:
        audio_bytes = record_ptt(args.device)
        transmit_to_backend(
            args.backend,
            audio_bytes,
            f"ptt_{int(time.time())}.wav",
            args.ranger,
            args.incident_type,
            args.description,
            args.location,
            args.priority,
            args.channel,
            "walkie_talkie",
        )
    else:
        listen_vox(args)


if __name__ == "__main__":
    main()
