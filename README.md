# Draft GIT
Draft GIT是一个为多文件文本集提供版本控制系统的编辑器。

## I.多文件文本集
Draft GIT将所有文本文件聚集在一个项目单元内。
```
sampleProject
├── .draftgit //存放该项目的配置信息
│   ├── .history //版本控制系统的历史记录
│   │   ├── history.json //历史记录索引
│   │   └── commits //更改溯源
│   ├── files.json //项目中文本文件的基本信息
│   ├── project.json //项目的基本信息
│   ├── resource.json //项目中外部引用资源的索引
│   ├── resource //项目中外部引用的资源
│   │   ├── resource1.png
│   │   ├── resource2.mp3
│   │   ├── resource3.skill
│   │   ├── resource4.vue
│   │   ├── resource5.ts
│   │   └── resource6.md
│   └── mods //可能的外部插件
│       ├── mods.json
│       └── mod1.modpack
├── Block.dg //全局块
├── Token.dg //全局词元
├── Noun.dg //全局固定语义
├── group1 //分组1
│   ├── text1.dg
│   └── text1.md
└── group2 //分组2
    ├── text2.dg
    └── text2.md
```
### 基于语义分词的存储系统
通过将单一的文本文件拆分成**多个最小语义单元的集合**，并识别上下文中高频特有名词，实现高效的自然语言标记。

### 文件拆分
单个文本文件会被编辑器拆分为多个块。以`text1.dg`举例：
```json
{
  file:
  [
    {
      origin:"text1.md",
    }
  ],

  layout:
  [
    {"id":0, #block.id:"960b5241eb6f8410"},
    {"id":1, #block.id:"664dedb16bfbb16d"}
  ],

}
```
`text1.dg`只决定引用哪些块，以及块的排列顺序，并通过`layout`从`Block.dg`中引入。

而主管块的`Block.dg`就会写入块的详细内容：
```json
{
  block:
  [
    {
      "content":"好想玩原神，云原神"
      "type":text,
      "id":"960b5241eb6f8410",
      occurrences:
      [
        {"id":0,#token.id:"2441df78"},
        {"id":1,#token.id:"7d6739ab"},
        {"id":2,#token.id:"d1597c51"},
        {"id":3,#token.id:"d03502c4"},
        {"id":4,#token.id:"32d42b97"},
        {"id":5,#token.id:"d1597c51"}
      ]
    },
    {
      "content":#resource.genshin,
      "alt":"genshin discript photo",
      "type":photo,
      "id":"664dedb16bfbb16d"
    },
  ],
  
}
```
```Block.dg```本身不决定词元，而是决定词元是否在块中引用以及词元在块中的排列。所有文本块通过`occurrences`属性排列词元，并获得`#token.id`指代的`Token.dg`中的词元内容。词元是以由`occurrences.id`从小到大排列的。

单个类型的数据成为一个块。例如：无换行的文本、单幅图片、单份引用内容。

#### 属性解释
|  属性  | content | type | id | occurrences |
|  :----:  | :----:  | :----: | :----: | :----: |
| 解释  | 块内容 | 块类型 | 块唯一ID | 词元排列与词元对象 |
| 接受的类型  | 文本/对象/链接 | text/photo/code/media/music | content或alt的SHA-256结果前16位 | 词元类对象 |

### 块拆分
文本会被拆分为**最小自然语言语义单元**，既**词元**。

例如一个文本块```好想玩原神，云原神```通过分词器拆分为`Token.dg`：
```json
{
  token:
  [
    {
      "text":"好想",
      "id":"2441df78",
      "tag":common
    },
    {
      "text":"玩",
      "id":"7d6739ab",
      "tag":common
    },
    {
      "text":"原神",
      "id":"d1597c51",
      "tag":noun
    },
    {
      "text":"云",
      "id":"32d42b97",
      "tag":common
    },
    {
      "text":",",
      "id":"d03502c4",
      "tag":common
    }
  ]
}
```
`token`是词元数据。

#### 属性解释
|  属性  | text | tag | id |
|  :----:  | :----:  | :----: | :----: |
| 解释  | 词元内容 | 词元类型 | 词元唯一ID |
| 接受的类型  | 文本 | common/noun | text的SHA-256结果前8位 |

#### 分词器
分词器是将文本拆分为**最小自然语言语义单元**的程序。在该项目中，我们使用“结巴”分词包。该包体最大的特点是词典载入方式灵活。


在保存或修改文件的同时，编辑器能通过`Noun.dg`读取或写入特有名词的定义：
```json
{
  noun:
  [
    {
      "text":"原神",
      "discript":"《原神》是由米哈游开发的动作角色扮演游戏，游戏具有动漫风格的开放世界环境，采用免费游玩和内购制抽卡的游戏模式。",
      "associate":#file.genshin //关联文件
    }
  ]
}
```
特有名词不会被拆分，其会被编辑器当作一个单独的词元而存在。
`associate`属性不会指向明确的类对象的内容，而是只在前端显示指向类对象的超链接。


### 类注册与引用
类是对内容索引的统称。通过类能够快速访问项目其他部分的内容，也可以通过插件提供的类来实行快速改动。

一般而言，类会在项目中自动创建，并存储在`project.json`中。
```json
{
  class:
  [
    {
      "name":"resource",
      "src":"/resource.json"
    },
    {
      "name":"mods",
      "src":"/mods/mods.json"
    }
  ]
}
```
其他文件能够直接通过引用类快速访问内容。如：
```json
"content":#resource.genshin
```
这就是指定`resource`类下的`genshin`对象。所有的`resource`类对象都来自于`project.json`中`class`的`src`属性指定的`/resource.json`。