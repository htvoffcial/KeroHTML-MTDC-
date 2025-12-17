/*
 * ファイル名: klang_full.js
 * 役割: KeroCodec APIとデコードロジックを統合し、DOMを即座に再構築する。
 */

// --- KeroCodec APIの定義 ---
const KeroCodec=(function(){
    const map={'00':'ケ','01':'ロ','10':'ッ','11':'、'};
    const reverseMap={'ケ':'00','ロ':'01','ッ':'10','、':'11'};

    function toBinary(str){
        const bytes=new TextEncoder().encode(str);
        const binary=[...bytes].map(b=>b.toString(2).padStart(8,'0')).join('');
        return{binary:binary,length:bytes.length*8}
    }

    function fromBinary(bin){
        try{
            // WARN: バイナリデータの長さチェックはAPI側で実施されているため、ここでは省略可能
            const bytes=bin.match(/.{1,8}/g).map(b=>parseInt(b.padStart(8,'0'),2));
            return new TextDecoder('utf-8').decode(new Uint8Array(bytes))
        }catch(e){
            console.error('デコードエラー:',e.message);
            return null
        }
    }

    function encode(text){
        if(typeof text!=='string'){console.error('エンコードエラー: 入力は文字列である必要があります。');return null}
        const{binary,length}=toBinary(text);
        let encoded='';
        for(let i=0;i<length;i+=2){
            const pair=binary.slice(i,i+2);
            // 最後のペアが1ビットの場合のパディング処理
            const paddedPair=pair.length<2?pair+'0'.repeat(2-pair.length):pair;
            encoded+=map[paddedPair]||''
        }
        return encoded+':'+length
    }

    function decode(encodedAll){
        if(typeof encodedAll!=='string'){console.error('デコードエラー: 入力は文字列である必要があります。');return null}
        if(!encodedAll.includes(':')){console.error('デコードエラー: 入力形式が不正です。"[encoded]:[bitLength]"の形式である必要があります。');return null}

        const[encoded,bitLengthStr]=encodedAll.split(':');
        const bitLength=parseInt(bitLengthStr,10);
        
        if(isNaN(bitLength)||bitLength<0){console.error('デコードエラー: 不正なビット長です。');return null}
        
        let binary='';
        for(let char of encoded){
            if(reverseMap[char]){
                binary+=reverseMap[char]
            }else{
                console.error(`デコードエラー: 不明な「ケロッ語」文字 "${char}" が含まれています。`);
                return null
            }
        }
        
        if(binary.length<bitLength){
            console.error(`デコードエラー: 変換されたバイナリ長 (${binary.length}) が指定ビット長 (${bitLength}) より短いか、データが破損しています。`);
            return null
        }
        binary=binary.slice(0,bitLength);

        return fromBinary(binary)
    }

    // グローバルに出す必要はないため、オブジェクトとして返さない
    return {encode:encode,decode:decode,getMap:()=>({...map}),getReverseMap:()=>({...reverseMap}),_toBinary:toBinary,_fromBinary:fromBinary}

})(); 
// KeroCodec APIの定義はここで完了し、すぐに使える状態になる。
// グローバルスコープには公開しないことで、よりクリーンな状態を保つ。


// --- デコードとDOM再構築のメインロジック (即時実行関数で囲む) ---
(function(){

    // KeroCodecは上記で定義済みなので、ここではチェック不要。直接利用します。
    const codec = KeroCodec; 
    const doc = document;
    let encodedHTML = '';

    // 1. このスクリプトタグ自身を見つける
    // document.currentScript プロパティを使って、現在実行中のスクリプト要素を取得するのが最も確実です。
    const selfScript = document.currentScript; 

    if (!selfScript) {
        console.error("klang_full.js: 自身のスクリプト要素を見つけられませんでした。");
        return;
    }

    // 2. エンコードされたHTML文字列を取得
    // スクリプトタグの直前のノードを取得 (これがケロッ語エンコードされたHTML文字列であると仮定)
    let encodedTextNode = selfScript.previousSibling;
    
    // 直前のノードがテキストノードであるかチェック
    if (encodedTextNode && encodedTextNode.nodeType === Node.TEXT_NODE) {
        encodedHTML = encodedTextNode.nodeValue.trim();
    } else {
        // 直前のノードが見つからない、またはテキストノードでない場合の代替エラー処理
        console.error("klang_full.js: エンコードされたHTMLコンテンツを含むテキストノードが見つかりませんでした。");
        // 最も可能性の高い原因は、テキストノードと<script>タグの間にコメントや余計なノードがあることです。
        return;
    }
    
    if (encodedHTML.length === 0) {
        console.error("klang_full.js: エンコードされたHTML文字列が空です。");
        return;
    }

    console.log("klang_full.js: デコードを開始します...");

    // 3. ケロッ語をデコード
    const decodedHTML = codec.decode(encodedHTML);

    if (decodedHTML === null) {
        console.error("klang_full.js: HTMLのデコードに失敗しました。");
        return;
    }

    // 4. DOMの再構築
    // document.writeでドキュメント全体を上書きし、ブラウザに再パースさせる
    try {
        doc.open(); 
        doc.write(decodedHTML); 
        doc.close();
        
        console.log("klang_full.js: DOMの再構築が完了しました。");

    } catch (e) {
        console.error("klang_full.js: DOMの書き込み中にエラーが発生しました:", e);
    }

})(); // 即時実行関数をきちんと呼び出す
