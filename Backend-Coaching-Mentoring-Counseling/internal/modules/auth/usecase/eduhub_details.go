package usecase

import (
	"bytes"
	"crypto/aes"
	"crypto/cipher"
	"encoding/base64"
	"encoding/json"
	"errors"
	"fmt"
	"strconv"
	"strings"
)

// Format atribut `code` dari portal SSO BPSDM (POST /api/portal/auth/sso):
//
//	"enc:v3:" + base64url(tanpa padding)( nonce(12) | ciphertext | tag(16) )
//
// dienkripsi AES-256-GCM dengan kunci SSO_DETAILS_KEY (base64 standar, 32 byte)
// dan AAD "sso.code:" + <klaim uuid dari JWT token SSO>.
const (
	eduhubCodePrefix  = "enc:v3:"
	eduhubCodeAADBase = "sso.code:"
	eduhubNonceSize   = 12
	eduhubTagSize     = 16
	eduhubKeySize     = 32
)

// EduhubDetails adalah data pegawai hasil dekripsi atribut `code` (sumber: Hubnet).
// Semua field opsional: nilai null / tidak ada menjadi string kosong.
type EduhubDetails struct {
	Username           string `json:"username"`
	NIP                string `json:"nip"`
	Name               string `json:"name"`
	Email              string `json:"email"`
	Telepon            string `json:"telepon"`
	Foto               string `json:"foto"`
	JenisKelamin       string `json:"jenis_kelamin"`
	TempatLahir        string `json:"tempat_lahir"`
	TanggalLahir       string `json:"tanggal_lahir"`
	JenisPegawai       string `json:"jenis_pegawai"`
	Pangkat            string `json:"pangkat"`
	Golongan           string `json:"golongan"`
	Eselon             string `json:"eselon"`
	JabatanStruktural  string `json:"jabatan_struktural"`
	JabatanFungsional  string `json:"jabatan_fungsional"`
	PendidikanTerakhir string `json:"pendidikan_terakhir"`
	KodeUnit           string `json:"kode_unit"`
	Unit               string `json:"unit"`
	KodeKantor         string `json:"kode_kantor"`
	Kantor             string `json:"kantor"`
	KodeSubkantor      string `json:"kode_subkantor"`
	Subkantor          string `json:"subkantor"`
}

// decryptEduhubCode mendekripsi atribut `code` portal SSO menjadi EduhubDetails.
// Error tidak pernah memuat isi code, plaintext, maupun kunci.
func decryptEduhubCode(code, keyB64, ssoToken string) (*EduhubDetails, error) {
	keyB64 = strings.TrimSpace(keyB64)
	if keyB64 == "" {
		return nil, errors.New("SSO_DETAILS_KEY belum diset")
	}
	key, err := base64.StdEncoding.DecodeString(keyB64)
	if err != nil {
		return nil, errors.New("SSO_DETAILS_KEY bukan base64 standar yang valid")
	}
	if len(key) != eduhubKeySize {
		return nil, fmt.Errorf("SSO_DETAILS_KEY harus 32 byte setelah decode base64, didapat %d byte", len(key))
	}

	if !strings.HasPrefix(code, eduhubCodePrefix) {
		return nil, errors.New("format atribut code SSO tidak dikenali (prefix bukan enc:v3:)")
	}
	encoded := strings.TrimRight(strings.TrimPrefix(code, eduhubCodePrefix), "=")
	raw, err := base64.RawURLEncoding.DecodeString(encoded)
	if err != nil {
		return nil, errors.New("atribut code SSO bukan base64url yang valid")
	}
	if len(raw) < eduhubNonceSize+eduhubTagSize {
		return nil, errors.New("atribut code SSO terlalu pendek")
	}

	uuidClaim, err := jwtUUIDClaim(ssoToken)
	if err != nil {
		return nil, err
	}

	block, err := aes.NewCipher(key)
	if err != nil {
		return nil, errors.New("gagal menyiapkan cipher AES untuk atribut code SSO")
	}
	gcm, err := cipher.NewGCMWithNonceSize(block, eduhubNonceSize)
	if err != nil {
		return nil, errors.New("gagal menyiapkan AES-GCM untuk atribut code SSO")
	}

	nonce, sealed := raw[:eduhubNonceSize], raw[eduhubNonceSize:] // sealed = ciphertext | tag
	plaintext, err := gcm.Open(nil, nonce, sealed, []byte(eduhubCodeAADBase+uuidClaim))
	if err != nil {
		return nil, errors.New("dekripsi atribut code SSO gagal: tag tidak cocok (kunci salah, uuid token tidak sesuai, atau data berubah)")
	}

	details, err := parseEduhubDetails(plaintext)
	if err != nil {
		return nil, err
	}
	return details, nil
}

// parseEduhubDetails mem-parse JSON hasil dekripsi secara toleran: setiap field
// opsional, null diabaikan, dan angka/boolean dikonversi ke string sehingga
// perubahan tipe kecil dari Hubnet tidak menggagalkan login.
func parseEduhubDetails(plaintext []byte) (*EduhubDetails, error) {
	dec := json.NewDecoder(bytes.NewReader(plaintext))
	dec.UseNumber()
	var raw map[string]interface{}
	if err := dec.Decode(&raw); err != nil {
		return nil, errors.New("hasil dekripsi atribut code SSO bukan objek JSON yang valid")
	}
	str := func(key string) string {
		switch v := raw[key].(type) {
		case string:
			return strings.TrimSpace(v)
		case json.Number:
			return v.String()
		case bool:
			return strconv.FormatBool(v)
		default:
			return ""
		}
	}
	return &EduhubDetails{
		Username:           str("username"),
		NIP:                str("nip"),
		Name:               str("name"),
		Email:              str("email"),
		Telepon:            str("telepon"),
		Foto:               str("foto"),
		JenisKelamin:       str("jenis_kelamin"),
		TempatLahir:        str("tempat_lahir"),
		TanggalLahir:       str("tanggal_lahir"),
		JenisPegawai:       str("jenis_pegawai"),
		Pangkat:            str("pangkat"),
		Golongan:           str("golongan"),
		Eselon:             str("eselon"),
		JabatanStruktural:  str("jabatan_struktural"),
		JabatanFungsional:  str("jabatan_fungsional"),
		PendidikanTerakhir: str("pendidikan_terakhir"),
		KodeUnit:           str("kode_unit"),
		Unit:               str("unit"),
		KodeKantor:         str("kode_kantor"),
		Kantor:             str("kantor"),
		KodeSubkantor:      str("kode_subkantor"),
		Subkantor:          str("subkantor"),
	}, nil
}

// jwtUUIDClaim mengambil klaim `uuid` dari payload JWT token SSO tanpa
// verifikasi tanda tangan (portal sudah memverifikasi token tersebut).
func jwtUUIDClaim(token string) (string, error) {
	parts := strings.Split(strings.TrimSpace(token), ".")
	if len(parts) != 3 {
		return "", errors.New("token SSO bukan JWT yang valid")
	}
	payload, err := base64.RawURLEncoding.DecodeString(strings.TrimRight(parts[1], "="))
	if err != nil {
		return "", errors.New("payload token SSO bukan base64url yang valid")
	}
	var claims struct {
		UUID string `json:"uuid"`
	}
	if err := json.Unmarshal(payload, &claims); err != nil {
		return "", errors.New("payload token SSO bukan JSON yang valid")
	}
	if strings.TrimSpace(claims.UUID) == "" {
		return "", errors.New("klaim uuid tidak ada di token SSO")
	}
	return claims.UUID, nil
}
