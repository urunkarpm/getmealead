use hmac::{Hmac,Mac}; use sha2::Sha256;
type HmacSha256=Hmac<Sha256>;
pub fn verify(secret:&str,body:&[u8],header:&str)->bool {
 let Some(value)=header.strip_prefix("sha256=") else{return false};
 let Ok(signature)=hex::decode(value) else{return false};
 let Ok(mut mac)=HmacSha256::new_from_slice(secret.as_bytes()) else{return false};
 mac.update(body); mac.verify_slice(&signature).is_ok()
}
#[cfg(test)] mod tests {
 use super::*;
 #[test] fn checks_hmac_and_rejects_tampering(){
  let body=b"{\"entry\":[]}";
  let mut mac=HmacSha256::new_from_slice(b"secret").unwrap(); mac.update(body);
  let header=format!("sha256={}",hex::encode(mac.finalize().into_bytes()));
  assert!(verify("secret",body,&header)); assert!(!verify("secret",b"other",&header));
 }
}
