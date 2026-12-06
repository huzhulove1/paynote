# 胡槟提交说明

这份说明只给你本人用。申请由你自己在官网提交。这个仓库不会替你提交，也不能代替你过审。

申请人姓名用 **胡槟**（Hu Bin）。GitHub 是 **huzhulove1**。不要用别的字形。

门户：https://circle.questbook.app/
项目页：https://www.circle.com/grant
开发者条款：https://console.circle.com/legal/developer-terms

2026-12-06 查看时，门户上的项目是 Cohort 2 - Circle Developer Grants Fall 2026 Batch，grant id `6992785dfb7e884efacadb1e`，当时显示仍在接受申请，没有截止日期。金额以 Circle 官网 FAQ 为准：10,000 到 100,000 USDC，多数在 10,000 到 20,000。本仓库建议申请 **12,000 USDC**。

## 1. 你必须自己做的事

下面这些没有人能代做：

1. 用你自己的邮箱注册并登录 https://circle.questbook.app/。
2. 通读 [APPLICATION.md](APPLICATION.md)。你不同意的句子删掉或改掉，再粘贴。
3. 在本机跑通 Paynote，并按 [DEMO.md](DEMO.md) 自己录 2 到 3 分钟视频。
4. 准备一个能收 USDC 的钱包地址，只在门户要求收款地址时填写。不要把私钥交给任何人，也不要写进仓库。
5. 如果表格要日历日期，把里程碑日期改成你做得到的日子。文里的「接受后 4 / 8 / 12 周」只是建议。
6. 最后由你点击提交。
7. 打开 https://console.circle.com/legal/developer-terms 自己读一遍。APPLICATION.md 里「I have read」那句，只有在你读过之后才能保留。没读完就改成你实际看过的范围。
8. 如果进入终选，按 Circle 的要求做 screening。不要在申请里写「我一定能过 KYC」或「中国大陆申请人没有合规问题」。

2026-12-06 能确认的只有：开发者条款禁止受制裁或受限地区，并要求商业用途而不是纯粹的家庭用途；我查到的页面没有把中国大陆点名为受限地区。这不是过审结论。

## 2. 先在本机看一遍产品

需要 Node.js 22 或更新版本。

```bash
npm install
npm start
```

浏览器打开 http://127.0.0.1:8787

没有 `.env` 时是沙箱模式：

- 页面上的区块高度、链 id `5042002`、USDC 余额来自 Arc 测试网，这是真的链上读取。
- 点结算得到的收据盖着 **SANDBOX**，没有交易哈希。不要把它说成链上转账。

可选的真转账（视频更有说服力，但不是启动所必需）：

```bash
npm run new-key
```

把打印出来的 `ARC_SETTLEMENT_PRIVATE_KEY` 放进 `.env`。用一个从未持有过主网资产的新密钥。到 https://faucet.circle.com 选 Arc Testnet，给这个地址领测试网 USDC。重启 `npm start`。横幅变成 Arc testnet 之后，再结算一笔小额（例如 0.05）。收据里的链接应打开 https://explorer.testnet.arc.io 。

Circle 钱包这条路径需要你自己的测试网 API key，不是主网 key：

1. 打开 https://console.circle.com ，注册开发者账号。能否注册、能否通过他们的审核，我没有替你验证。
2. 生成 entity secret，并在控制台登记。密钥只放在你自己的 `.env`。
3. 在 `ARC-TESTNET` 上创建一个 developer-controlled wallet，用水龙头给它打测试网 USDC。
4. 在 `.env` 里同时填写 `CIRCLE_API_KEY`、`CIRCLE_ENTITY_SECRET`、`CIRCLE_WALLET_ADDRESS`。三个要齐，否则程序会拒绝启动。三个都填时，结算走 Circle，不再走本地私钥。
5. 重启后再录一段，收据上应同时有 Circle transaction id 和 Arc 交易哈希。

`.env` 和 `data/` 不要提交，不要放进视频。

## 3. 录视频

脚本在 [DEMO.md](DEMO.md)。用英文或中文都可以，和你在门户里的语言一致更省事。申请正文是英文。

视频里要能看见：

- 横幅上的模式（Sandbox、Arc testnet 或 Circle Wallets）
- Arc 测试网的区块高度在变，或至少是一次真实读取
- 创建一笔 note，再结算
- 沙箱收据上的 SANDBOX 和「没有交易哈希」；如果你已经领到测试币，再给一个浏览器里的交易链接

不要出现用户数、收入、公司名。这些都不存在。不要说本地 agent 按钮是 Circle 的 Agent Stack。那个按钮只调用本程序自己的接口，不调用模型。

## 4. 评委要能打开代码

申请表如果要仓库链接，私有草稿他们打不开。你需要一个公开地址，例如你自己的 GitHub 仓库 `huzhulove1` 名下，或你在 Origin 上发布并分享后的地址。

当前代码在一个私有 Origin 草稿里，评委打不开：

https://origin.cursor.com/git/ranzhulove1/tmp-fca671628f770856

工作分支是 `cursor/paynote-demo-8915`。默认分支如果已经包含同样的文件，直接用默认分支即可。把代码推到你自己能公开的仓库之后，再把那个公开链接填进申请。不要填一个你自己也打不开的地址。

公开之前确认里面没有 `.env`，没有私钥，没有 API key。

## 5. 门户上怎么贴

打开 https://circle.questbook.app/ ，进入 Cohort 2（Fall 2026）。字段名称如果和下面不完全一样，按意思对应。没有对应字段就不要硬编。

| 门户里大致在问 | 从这里复制 |
| --- | --- |
| 提案名称 | APPLICATION.md 的 Proposal name |
| 一两句摘要 | tl;dr |
| 个人简介 | short bio |
| 项目或业务 | project description |
| 团队 | team |
| 已经做出了什么 | what is already shipped |
| Circle 和 Arc | Circle and Arc |
| 路线图 | roadmap，需要更细时附上 ROADMAP.md |
| 里程碑和金额 | milestones and ask。三笔都是 4,000 USDC，合计 12,000 |
| 用户、收入、合作 | traction。都是 0 或 none |
| 以后如何不靠拨款 | path toward independence |
| 你在哪里、审查 | screening and where I live |
| 是否用了 AI | AI assistance。被问到就按那段如实说 |

金额不要改成 100,000。没有使用数据时，那个数字和官网 FAQ 不符。

里程碑不要写成「已经完成」。备忘录、每日上限、托管合约都还没做。现在已经做完的是本仓库里的演示：沙箱收据、Arc 测试网读取，以及在你提供测试网密钥之后的 USDC 转账。

## 6. 不要写进去的话

- 不要写已有用户、收入、试点或合作。
- 不要写已成立公司，或有海外主体。
- 不要写「已确认可以通过 KYC / 制裁审查」。
- 不要写 Circle 已经认可本项目，或本产品和 Circle 有官方关系。页面页脚写的是独立演示。
- 不要编造 Circle 关于 AI 撰写申请的政策。查不到就说查不到，并说明初版由 AI 协助起草、提交前由你本人审阅。
- 不要把沙箱收据说成链上交易量。
- 不要用主网资金做演示。

## 7. 提交之后

门户里可以查看状态。终选才会进入 screening 和技术复审。拨款如果通过，也是按里程碑支付，不是一笔付清。里程碑以你和 Circle 最后写定为准，申请里的三条是你的提议。

提交前再对一遍：姓名是胡槟，金额是 12,000 USDC，视频是你自己录的，仓库链接打得开。
