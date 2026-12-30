#!/bin/bash
# Gets an Ubuntu machine with a big NVIDIA GPU (tried on an AWS g7e.2xlarge, 96 GB) ready to record.
#   ./setup.sh [DISK]    DISK: a fast folder with 60 GB free for models and takes.
# On AWS that is /opt/dlami/nvme, which is wiped every time the machine stops: copy `final` off before that.
set -euo pipefail
cd "$(dirname "$0")"
DISK=${1:-$PWD}; mkdir -p "$DISK/voice/models" "$DISK/voice/out"
ln -sfn "$DISK/voice/models" models; ln -sfn "$DISK/voice/out" out
cat > env.sh <<EOF
export HF_HOME="$DISK/voice/hf" TORCH_HOME="$DISK/voice/hf/torch" UV_CACHE_DIR="$DISK/voice/uv" UV_PYTHON_INSTALL_DIR="$DISK/voice/python"
export HF_HUB_DISABLE_TELEMETRY=1 HF_HUB_DISABLE_IMPLICIT_TOKEN=1 HF_XET_HIGH_PERFORMANCE=1 UV_NO_PROGRESS=1 TOKENIZERS_PARALLELISM=false PYTORCH_ALLOC_CONF=expandable_segments:True
export PATH="$DISK/voice/venv/bin:$HOME/.local/bin:\$PATH"
EOF
source env.sh
command -v ffmpeg espeak-ng > /dev/null && [ "$(command -v ffmpeg espeak-ng | wc -l)" = 2 ] || { sudo apt-get update -qq; sudo DEBIAN_FRONTEND=noninteractive apt-get install -y -qq ffmpeg espeak-ng > /dev/null; }
command -v uv > /dev/null || curl -LsSf https://astral.sh/uv/install.sh | sh
[ -x "$DISK/voice/venv/bin/python" ] || uv venv -q --python 3.12 "$DISK/voice/venv"
uv pip install -q --python "$DISK/voice/venv/bin/python" -r requirements.txt
python - <<'PY'
import concurrent.futures, urllib.request, torch
from huggingface_hub import snapshot_download
WANT = {
    'tts': ('OpenMOSS-Team/MOSS-TTS-v1.5', 'e67c3af90c539c7cd018ea9d11563b93126a5423', None),                    # says the lines
    'codec': ('OpenMOSS-Team/MOSS-Audio-Tokenizer', '3cd226ba2947efa357ef453bcad111b6eafba782', None),           # turns what it writes into sound
    'whisper-turbo': ('openai/whisper-large-v3-turbo', '41f01f3fe87f28c78e2fbf8b568835947dd65ed9', ['*.json', '*.txt', 'model.safetensors']),  # writes down the words
    'phones': ('facebook/wav2vec2-lv-60-espeak-cv-ft', 'ae45363bf3413b374fecd9dc8bc1df0e24c3b7f4', None),       # writes down the speech sounds
    'aligner': ('charsiu/en_w2v2_fc_10ms', 'e9bf8dd314313fc57f6e4d0b5425bde4bbeac80f', None),                    # finds where each sound is
    'aligner-names': ('charsiu/tokenizer_en_cmu', None, None),
}
get = lambda i: snapshot_download(i[1][0], revision=i[1][1], local_dir=f'models/{i[0]}', allow_patterns=i[1][2])
with concurrent.futures.ThreadPoolExecutor(3) as pool: list(pool.map(get, WANT.items()))
urllib.request.urlretrieve('https://raw.githubusercontent.com/cmusphinx/cmudict/master/cmudict.dict', 'models/cmudict.dict')
torch.hub.load('tarepan/SpeechMOS:v1.2.0', 'utmos22_strong', trust_repo=True)                                     # guesses how natural it sounds
assert torch.cuda.is_available(), 'no GPU'; print('READY', torch.cuda.get_device_name())
PY
