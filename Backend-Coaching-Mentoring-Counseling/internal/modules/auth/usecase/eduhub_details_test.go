package usecase

import (
	"crypto/aes"
	"crypto/cipher"
	"crypto/rand"
	"encoding/base64"
	"strings"
	"testing"

	userdomain "github.com/kalanara/cmc-backend/internal/modules/user/domain"
)

// Data fiktif untuk test (bukan data pegawai sebenarnya).
const sampleDetailsJSON = `{"allow_trial_login":0,"email":"budi@kemenhub.go.id","eselon":null,"foto":"","golongan":"III/b",` +
	`"jabatan_fungsional":"Pranata Komputer Ahli Pertama","jabatan_struktural":null,"jenis_kelamin":"L","jenis_pegawai":"pns",` +
	`"kantor":"Sekretariat Badan Pengembangan Sumber Daya Manusia Perhubungan","kode_kantor":"008001000000000",` +
	`"kode_subkantor":"008001006000000","kode_unit":"008000000000000","name":"BUDI SANTOSO, S.T.","nik":"0000000000000000",` +
	`"nip":"199001012020011001","pangkat":"Penata Muda Tingkat I","pendidikan_terakhir":"D-IV","properties":"\"{}\"","status":1,` +
	`"subkantor":"Bagian Hukum, Hubungan Masyarakat, dan Umum","tanggal_lahir":"1990-01-01","telepon":"080000000000",` +
	`"tempat_lahir":"JAKARTA","unit":"Badan Pengembangan Sumber Daya Manusia Perhubungan","username":"199001012020011001"}`

func makeJWT(t *testing.T, payload string) string {
	t.Helper()
	enc := base64.RawURLEncoding
	return enc.EncodeToString([]byte(`{"alg":"HS256","typ":"JWT"}`)) + "." +
		enc.EncodeToString([]byte(payload)) + "." + enc.EncodeToString([]byte("sig"))
}

func encryptCode(t *testing.T, key []byte, aad, plaintext string) string {
	t.Helper()
	block, err := aes.NewCipher(key)
	if err != nil {
		t.Fatal(err)
	}
	gcm, err := cipher.NewGCM(block)
	if err != nil {
		t.Fatal(err)
	}
	nonce := make([]byte, 12)
	if _, err := rand.Read(nonce); err != nil {
		t.Fatal(err)
	}
	sealed := gcm.Seal(nil, nonce, []byte(plaintext), []byte(aad)) // ciphertext | tag
	return "enc:v3:" + base64.RawURLEncoding.EncodeToString(append(nonce, sealed...))
}

func newKey(t *testing.T) ([]byte, string) {
	t.Helper()
	key := make([]byte, 32)
	if _, err := rand.Read(key); err != nil {
		t.Fatal(err)
	}
	return key, base64.StdEncoding.EncodeToString(key)
}

func TestDecryptEduhubCode(t *testing.T) {
	key, keyB64 := newKey(t)
	const uuid = "fd9a7485-edb6-4a96-ab08-42a9134abfe6"
	token := makeJWT(t, `{"exp":1798021609,"type_token":"sso","uuid":"`+uuid+`"}`)
	code := encryptCode(t, key, "sso.code:"+uuid, sampleDetailsJSON)

	t.Run("sukses", func(t *testing.T) {
		d, err := decryptEduhubCode(code, keyB64, token)
		if err != nil {
			t.Fatalf("unexpected error: %v", err)
		}
		if d.NIP != "199001012020011001" || d.Unit == "" || d.Kantor == "" || d.Golongan != "III/b" {
			t.Fatalf("hasil parse tidak sesuai: %+v", d)
		}
		if d.Eselon != "" || d.JabatanStruktural != "" {
			t.Fatalf("null harus menjadi string kosong: %+v", d)
		}
	})

	t.Run("dengan padding base64", func(t *testing.T) {
		padded := code
		for (len(padded)-len("enc:v3:"))%4 != 0 {
			padded += "="
		}
		if _, err := decryptEduhubCode(padded, keyB64, token); err != nil {
			t.Fatalf("unexpected error: %v", err)
		}
	})

	cases := []struct {
		name, code, key, token, want string
	}{
		{"uuid salah", code, keyB64, makeJWT(t, `{"uuid":"lain"}`), "tag tidak cocok"},
		{"kunci salah", code, func() string { _, k := newKey(t); return k }(), token, "tag tidak cocok"},
		{"data berubah", code[:len(code)-2] + "AA", keyB64, token, "tag tidak cocok"},
		{"prefix salah", strings.Replace(code, "enc:v3:", "enc:v2:", 1), keyB64, token, "prefix"},
		{"kunci kosong", code, "", token, "SSO_DETAILS_KEY belum diset"},
		{"kunci bukan 32 byte", code, base64.StdEncoding.EncodeToString(make([]byte, 16)), token, "32 byte"},
		{"token tanpa uuid", code, keyB64, makeJWT(t, `{"exp":1}`), "klaim uuid"},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			_, err := decryptEduhubCode(tc.code, tc.key, tc.token)
			if err == nil || !strings.Contains(err.Error(), tc.want) {
				t.Fatalf("want error containing %q, got %v", tc.want, err)
			}
			if strings.Contains(err.Error(), tc.key) && tc.key != "" {
				t.Fatalf("error tidak boleh memuat kunci")
			}
		})
	}
}

func TestApplyEduhubDetails(t *testing.T) {
	d, err := parseEduhubDetails([]byte(sampleDetailsJSON))
	if err != nil {
		t.Fatal(err)
	}
	user := &userdomain.User{Eselon: "lama", Phone: "lama"}
	applyEduhubDetails(user, d)

	want := map[string][2]string{
		"Phone":                            {user.Phone, "080000000000"},
		"JenisKelamin":                     {user.JenisKelamin, "L"},
		"TempatLahir":                      {user.TempatLahir, "JAKARTA"},
		"TanggalLahir":                     {user.TanggalLahir, "1990-01-01"},
		"StatusKepegawaian":                {user.StatusKepegawaian, "PNS"},
		"PangkatGolongan":                  {user.PangkatGolongan, "Penata Muda Tingkat I (III/b)"},
		"Jabatan":                          {user.Jabatan, "Pranata Komputer Ahli Pertama"},
		"JenisJabatan":                     {user.JenisJabatan, "Fungsional"},
		"SatuanKerja":                      {user.SatuanKerja, "Badan Pengembangan Sumber Daya Manusia Perhubungan"},
		"UnitKerja":                        {user.UnitKerja, "Sekretariat Badan Pengembangan Sumber Daya Manusia Perhubungan"},
		"SubUnitKerja":                     {user.SubUnitKerja, "Bagian Hukum, Hubungan Masyarakat, dan Umum"},
		"SubUnitKerjaKode":                 {user.SubUnitKerjaKode, "008001006000000"},
		"PendidikanTerakhir":               {user.PendidikanTerakhir, "D-IV"},
		"Eselon (null tidak menimpa)":      {user.Eselon, "lama"},
		"AvatarURL (kosong tidak menimpa)": {user.AvatarURL, ""},
	}
	for field, gw := range want {
		if gw[0] != gw[1] {
			t.Errorf("%s = %q, want %q", field, gw[0], gw[1])
		}
	}
}
