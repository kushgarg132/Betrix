# Stand-in for Google's key server, for the local e2e run only. Usage: google.py (serves), or import token().
import socket,ssl,json,threading,datetime,time,os,subprocess
import jwt
from cryptography.hazmat.primitives.asymmetric import rsa
from cryptography.hazmat.primitives import serialization as s
d=os.path.dirname(os.path.abspath(__file__))+'/.tmp/'; os.makedirs(d,exist_ok=True)
if not os.path.exists(d+'g.key'):
    k=rsa.generate_private_key(public_exponent=65537,key_size=2048)
    open(d+'g.key','wb').write(k.private_bytes(s.Encoding.PEM,s.PrivateFormat.PKCS8,s.NoEncryption()))
key=s.load_pem_private_key(open(d+'g.key','rb').read(),None)
def token(sub,name,nonce='x'):
    return jwt.encode(dict(iss='https://accounts.google.com',aud='e2e',sub=sub,name=name,email=sub+'@example.com',email_verified=True,nonce=nonce,iat=int(time.time()),exp=int(time.time())+3600),key,algorithm='RS256',headers={'kid':'e2e'})
def serve():
    jwk=json.loads(jwt.algorithms.RSAAlgorithm.to_jwk(key.public_key())); jwk.update(kid='e2e',alg='RS256',use='sig',key_ops=['verify']); body=json.dumps({'keys':[jwk]}).encode()
    if not os.path.exists(d+'g.crt'):
        subprocess.run(['openssl','req','-x509','-new','-key',d+'g.key','-out',d+'g.crt','-days','9','-subj','/CN=www.googleapis.com','-addext','subjectAltName=DNS:www.googleapis.com'],check=True)
        subprocess.run(['keytool','-importcert','-noprompt','-alias','g','-file',d+'g.crt','-keystore',d+'g.p12','-storetype','PKCS12','-storepass','changeit'],check=True)
    ctx=ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER); ctx.load_cert_chain(d+'g.crt',d+'g.key')
    l=socket.create_server(('127.0.0.1',18090)); print('up',flush=True)
    def one(c):
        try:
            c.recv(4096); c.sendall(b'HTTP/1.1 200 OK\r\n\r\n'); t=ctx.wrap_socket(c,server_side=True); t.recv(4096)
            t.sendall(b'HTTP/1.1 200 OK\r\nContent-Type: application/json\r\nConnection: close\r\nContent-Length: %d\r\n\r\n'%len(body)+body); t.close()
        except Exception as e: print(e,flush=True)
    while True: threading.Thread(target=one,args=(l.accept()[0],)).start()
if __name__=='__main__': serve()
