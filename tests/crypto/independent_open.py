#!/usr/bin/env python3
"""Independent check of the Blue Cranes backup format (Stage 1 spec v3.6, test E10).

Written only from the specification, with Python's `cryptography` library - no code shared with the app.
  open  <backup> <keyfile> (--password PW | --recovery "24 words")   -> prints SHA-256 of the opened contents
  make  <plain> <keyfile> <out>                                       -> writes a backup file the browser must open
"""
import base64, hashlib, json, os, struct, sys, unicodedata
from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric import padding
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
from cryptography.hazmat.primitives.kdf.pbkdf2 import PBKDF2HMAC
from cryptography.hazmat.primitives.kdf.hkdf import HKDF

MIB, HDR, TAG = 4194304, 552, 16
OAEP = padding.OAEP(mgf=padding.MGF1(hashes.SHA256()), algorithm=hashes.SHA256(), label=None)
HERE = os.path.dirname(os.path.abspath(__file__))
WORDLIST = os.path.join(HERE, '..', '..', 'shared', 'bip39-english.txt')


def key_id(spki):
    return hashlib.sha256(spki).digest()[:4]


def lock_aad(kid, who):
    return b'BCOKEY1' + kid + who


def entropy_from_words(phrase):
    words = open(WORDLIST, encoding='utf-8').read().split()
    assert hashlib.sha256(open(WORDLIST, 'rb').read()).hexdigest() == '2f5eed53a4727b4bf8880d8f3f199efc90e58503646d9ff8eff3a2ed3b24dbda'
    index = {w: i for i, w in enumerate(words)}
    parts = [unicodedata.normalize('NFKD', w).lower().strip() for w in phrase.split()]
    if len(parts) != 24:
        raise ValueError('need 24 words')
    bits = 0
    for w in parts:
        bits = (bits << 11) | index[w]          # KeyError = not a recovery word
    ent, cs = (bits >> 8).to_bytes(32, 'big'), bits & 0xFF
    if hashlib.sha256(ent).digest()[0] != cs:
        raise ValueError('checksum')
    return ent


def private_key(kf, password=None, recovery=None):
    spki = base64.b64decode(kf['pub'])
    kid = key_id(spki)
    if password is not None:
        c = kf['pw']
        k = PBKDF2HMAC(algorithm=hashes.SHA256(), length=32, salt=base64.b64decode(c['salt']), iterations=c['iterations']).derive(
            unicodedata.normalize('NFC', password).encode('utf-8'))
        who = b'PW'
    else:
        c = kf['rc']
        k = HKDF(algorithm=hashes.SHA256(), length=32, salt=base64.b64decode(c['salt']), info=b'BCO backup recovery v1').derive(entropy_from_words(recovery))
        who = b'RC'
    pkcs8 = AESGCM(k).decrypt(base64.b64decode(c['nonce']), base64.b64decode(c['wrapped']), lock_aad(kid, who))
    return serialization.load_der_private_key(pkcs8, password=None)


def open_backup(data, priv):
    h = data[:HDR]
    assert h[:6] == b'BCOENC' and h[6] == 1
    L = struct.unpack('>Q', h[23:31])[0]
    assert struct.unpack('>I', h[19:23])[0] == MIB and struct.unpack('>H', h[31:33])[0] == 512
    n = max(1, -(-L // MIB))
    if len(data) != HDR + L + TAG * n:
        raise ValueError('damaged or incomplete')
    file_key = priv.decrypt(h[33:545], OAEP)
    prefix, out, r = h[545:552], bytearray(), HDR
    g = AESGCM(file_key)
    for i in range(n):
        plen = min(MIB, L - i * MIB)
        nonce = prefix + struct.pack('>I', i) + bytes([1 if i == n - 1 else 0])
        out += g.decrypt(nonce, data[r:r + plen + TAG], h)
        r += plen + TAG
    return bytes(out)


def make_backup(plain, kf):
    spki = base64.b64decode(kf['pub'])
    pub = serialization.load_der_public_key(spki)
    file_key = AESGCM.generate_key(bit_length=256)
    wrapped = pub.encrypt(file_key, OAEP)
    prefix, L = os.urandom(7), len(plain)
    n = max(1, -(-L // MIB))
    import time
    header = b'BCOENC' + bytes([1]) + key_id(spki) + struct.pack('>Q', int(time.time() * 1000)) + struct.pack('>I', MIB) + struct.pack('>Q', L) + struct.pack('>H', 512) + wrapped + prefix
    assert len(header) == HDR
    g, out = AESGCM(file_key), bytearray(header)
    for i in range(n):
        nonce = prefix + struct.pack('>I', i) + bytes([1 if i == n - 1 else 0])
        out += g.encrypt(nonce, plain[i * MIB:(i + 1) * MIB], header)
    return bytes(out)


if __name__ == '__main__':
    cmd = sys.argv[1]
    if cmd == 'open':
        data, kf = open(sys.argv[2], 'rb').read(), json.load(open(sys.argv[3]))
        if sys.argv[4] == '--password':
            priv = private_key(kf, password=sys.argv[5])
        else:
            priv = private_key(kf, recovery=sys.argv[5])
        print(hashlib.sha256(open_backup(data, priv)).hexdigest())
    elif cmd == 'make':
        kf = json.load(open(sys.argv[3]))
        open(sys.argv[4], 'wb').write(make_backup(open(sys.argv[2], 'rb').read(), kf))
        print('ok')
