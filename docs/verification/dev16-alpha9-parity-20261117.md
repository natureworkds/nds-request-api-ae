# DEV-16：alpha.9四入口HTTP行为与默认留存关联

| 版本 | 日期 | 修订 |
| --- | --- | --- |
| v1.0 | 2026-11-17 | 同候选重新生成/严格类型/生产，四入口各行为与128留存边界实际复验，明确动态导入和共享流补充的范围。 |

同alpha.9四生成HTTP入口各12项行为及160突发接纳/取消/复用通过；69HTTP/2WS、无未捕获异常，7个共享类型负例通过。动态模块已静态引用，不算冷lazy；共享流缩小限额单列，完整跨协议组合/平台仍未验。

[机器JSON](dev16-alpha9-parity-20261117.json)、[准备/调用日志](dev16-alpha9-parity-20261117.txt)、[类型记录](dev16-alpha9-parity-types-20261117.json)。SDK、冻结tarball和templ均未改；未出现新的运行失败，不虚构首轮反例，原alpha.7/8失败仍在各自历史记录。

## 如何执行及版本

固定3.0.0-alpha.9，SHA256 `0f5471891c0ac7cb6e639f99d05a4366911bc6854b3e3bdad5b823479f9c905b`，全部69客户端JS逐项匹配。复用已实际安装的含空格SSR宿主依赖，新目录包内CLI pull/apply、严格编译和生产构建；不是本轮全新安装、SSR或templ导航。Node22.22.2、Chrome/157.0.8103.52。直接CDP启动独立Chrome和本地HTTP/SSE/WS协议服务，所有服务/浏览器正常收尾。

四入口分别为总门面api.sample、source独立sample、import()返回sample、createGeneratedApi(explicit).sample。前三者绑定默认实例/runtime路由，工厂绑定独立实例/other路由；销毁工厂后默认调用继续，销毁默认后API_DEFAULT_NOT_READY且不发网。静态/source对象相等；24次并发import共用一次显式模块Promise缓存。由于模块已被静态引用，此样例不证明冷加载、加载失败重试或SDK lazy能力。

## 四入口分别真实调用

| 检查 | 四入口结果 |
| --- | --- |
| 默认返回/完整响应 | 原业务体code500照常返回；withResponse状态200、body/data与x-profile头正确 |
| 认证 | 各入口两次全局synthetic-global、一次请求synthetic-local、一次auth:none，路径归属正确 |
| 匿名接口 | 四次均无认证；不靠路径猜匿名 |
| 失败及提示 | 每入口422原体/full各一次API_HTTP_FAILED，isError(422)与REJECTED模型正确；401读/写AUTH_REJECTED，坏JSON API_PARSE_FAILED；sourceId/operation可定位 |
| 取消/元数据 | 每入口一个已到服务端hold取消得API_ABORTED；$meta冻结且路径正确 |
| 留存默认128 | 各160次突发，128接纳、32 API_QUEUE_FULL且not-sent/limit128；接纳项取消得128 API_ABORTED，后续echo成功 |

四入口合计640次突发尝试，512接纳后取消、128发网前拒绝。服务端各批实际到达数合计8；这是HTTP1浏览器调度观察，不是每入口8个物理在途的证明。峰值HTTP为2；默认物理并发8/排队15秒有[独立同包HTTP2三轮证据](dev16-alpha9-local-matrix-20261117.md)，不把本组逻辑接纳写成实际发网数。

另运行共享工厂资源补充：160尝试/128接纳/32拒绝，取消和三次释放复用；一个缺provider负例发网前失败。SSE连接上限显式缩至2、WS消费者消息数显式4，验证拒绝/关闭/复用及gapPossible；不是流默认值生产校准，也不是每个入口都执行了该流组。该补充P0仅3条请求实际到服务器。

共69HTTP、2WS握手，最终HTTP/SSE/WS活动数0，Runtime.exceptionThrown为0。8条422、4条401读、4条401写是预期失败，Log网络资源错误不等同未捕获应用异常；机器记录保留原始Log条目。所有调用只到本机夹具，无真实token或生产后端通过声明。

## 类型和复核

真实生成树与入口fixture严格编译，原体/完整响应、参数、状态和错误模型共享7负例通过，另有原入口3个字段/参数负例；不按四入口各7来外推覆盖，不手写DTO或补any。编译前后生产文件SHA一致，字节由本轮类型JSON保存。

在AE根目录和Node22下，有本机原始目录时执行：

```sh
node scripts/record-entry-parity-v3.mjs
```

预期输出entries4、admissions4、http69、实际入口held8、共享P0held3、peak2、ws2；会重算本轮JSON/TXT，不重新发请求。新采集须新output目录，prepare-entry-runtime按profile重新生成后运行run-entry-parity，不能覆盖现有Chrome目录/记录。

## 尚未验证与下一步

四入口的全部SSE/WS、批量、幂等、业务策略组合仍未完整覆盖；冷独立loader认证/错误/并发/重试语义未验证，lazy仍按体积未达标延期。自然GC/整夜/RSS/后台、最低/稳定浏览器/Windows及真实后端协议仍未验证。

下一步按RL01–RL44及E/AC逐项梳理同包已有测试归属，优先选择可在本机补的组合缺口；不能只凭入口HTTP通过将所有资源或跨协议组合标为完成。DEV-16/17保持开发中，180项完整E/AC状态不变。无CI/推送/发布。
